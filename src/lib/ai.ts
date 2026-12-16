import "server-only";
import type { z } from "zod";

// Thin client for any OpenAI-compatible chat API. Defaults to Groq's free tier;
// set AI_BASE_URL / AI_MODEL to use Google Gemini's OpenAI-compatible endpoint
// (https://generativelanguage.googleapis.com/v1beta/openai, gemini-2.5-flash) instead.

const BASE_URL = process.env.AI_BASE_URL || "https://api.groq.com/openai/v1";
export const AI_MODEL = process.env.AI_MODEL || "openai/gpt-oss-120b";

export class AiUnavailableError extends Error {}

export function isAiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

interface ChatOptions<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  temperature?: number;
  maxTokens?: number;
}

/**
 * Ask the model for a JSON object and validate it with zod.
 * Retries once when the model returns malformed or off-schema JSON.
 */
export async function chatJSON<T>({ system, user, schema, temperature = 0.3, maxTokens = 2500 }: ChatOptions<T>): Promise<T> {
  if (!isAiConfigured()) throw new AiUnavailableError("AI_API_KEY is not set");

  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.AI_API_KEY}`,
        },
        body: JSON.stringify({
          model: AI_MODEL,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: "json_object" },
          // gpt-oss models reason before answering; keep it short for snappy UI.
          ...(AI_MODEL.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
          messages: [
            { role: "system", content: system },
            {
              role: "user",
              content: attempt === 0 ? user : `${user}\n\nYour previous reply was invalid (${lastError}). Reply with valid JSON matching the schema only.`,
            },
          ],
        }),
        signal: AbortSignal.timeout(25_000),
      });
    } catch (e) {
      throw new AiUnavailableError(`AI request failed: ${e instanceof Error ? e.message : String(e)}`);
    }

    if (res.status === 429) throw new AiUnavailableError("AI rate limit reached — try again in a minute");
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new AiUnavailableError(`AI provider error ${res.status}: ${body.slice(0, 200)}`);
    }

    const payload = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content ?? "";
    try {
      const parsed = schema.safeParse(JSON.parse(content));
      if (parsed.success) return parsed.data;
      lastError = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    } catch {
      lastError = "not valid JSON";
    }
  }
  throw new AiUnavailableError(`AI returned an unexpected format (${lastError})`);
}
