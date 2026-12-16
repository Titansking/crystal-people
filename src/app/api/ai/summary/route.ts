import { z } from "zod";
import { AI_MODEL, AiUnavailableError } from "@/lib/ai";
import { summarizeGrowth, summarySourceHash, summaryResult } from "@/lib/ai-features";
import { listReviewsFor } from "@/lib/reviews";
import { errorResponse, HttpError, requireRole } from "@/lib/session";
import { db } from "@/lib/supabase";
import { findUser } from "@/lib/users";

const body = z.object({ employeeId: z.string().optional(), refresh: z.boolean().optional() });

export async function POST(req: Request) {
  try {
    const user = await requireRole("manager", "employee");
    const parsed = body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) throw new HttpError(400, "Invalid request");

    // Employees can only summarise themselves; managers can summarise anyone.
    const targetId = user.role === "employee" ? user.id : parsed.data.employeeId;
    const employee = findUser(targetId);
    if (!employee || employee.role !== "employee") throw new HttpError(400, "Unknown employee");

    const reviews = await listReviewsFor(employee.id);
    if (reviews.length < 2) {
      return Response.json({ summary: null, reason: "At least two monthly reviews are needed for a trend summary." });
    }

    // Cache: regenerate only when the underlying reviews change.
    const hash = summarySourceHash(reviews);
    if (!parsed.data.refresh) {
      const { data: cached } = await db()
        .from("ai_summaries")
        .select("summary, source_hash, generated_at")
        .eq("employee_id", employee.id)
        .maybeSingle();
      const ok = cached && cached.source_hash === hash && summaryResult.safeParse(cached.summary).success;
      if (ok) return Response.json({ summary: cached.summary, generatedAt: cached.generated_at, cached: true });
    }

    const summary = await summarizeGrowth({
      employeeName: employee.name,
      employeeTitle: employee.title,
      reviewsNewestFirst: reviews,
    });
    const generatedAt = new Date().toISOString();
    const { error } = await db().from("ai_summaries").upsert({
      employee_id: employee.id,
      source_hash: hash,
      summary,
      model: AI_MODEL,
      generated_at: generatedAt,
    });
    if (error) console.error("Failed to cache summary", error.message);
    return Response.json({ summary, generatedAt, cached: false });
  } catch (err) {
    if (err instanceof AiUnavailableError) return Response.json({ error: err.message }, { status: 503 });
    return errorResponse(err);
  }
}
