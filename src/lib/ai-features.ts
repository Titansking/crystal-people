import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { chatJSON } from "./ai";
import {
  DIMENSIONS,
  SCORE_LABELS,
  dimensionStats,
  largeSwings,
  monthLabel,
  overall,
  type Review,
  type Scores,
} from "./review-utils";

// ---------------------------------------------------------------------------
// Shared formatting: give the model compact, factual context.
// ---------------------------------------------------------------------------

function scoreLines(s: Scores): string {
  return DIMENSIONS.map((d) => `- ${d.label}: ${s[d.key]}/5 (${SCORE_LABELS[s[d.key]]})`).join("\n");
}

function historyBlock(reviewsNewestFirst: Review[], limit: number): string {
  const items = reviewsNewestFirst.slice(0, limit);
  if (items.length === 0) return "No previous reviews.";
  return items
    .map(
      (r) =>
        `${monthLabel(r.review_month)} — Quality ${r.output_quality}, Attendance ${r.attendance}, Teamwork ${r.teamwork}\nComment: "${r.comment}"`,
    )
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// 1. Draft a review comment from the manager's rough notes.
// ---------------------------------------------------------------------------

export const draftResult = z.object({
  comment: z.string().min(20),
  missing_evidence: z.array(z.string()).max(3).default([]),
});
export type DraftResult = z.infer<typeof draftResult>;

export async function draftComment(args: {
  employeeName: string;
  employeeTitle: string;
  month: string;
  scores: Scores;
  notes: string;
  history: Review[];
}): Promise<DraftResult> {
  const system = `You help a manager write a monthly performance review comment for one employee.

Rules:
- Write in the manager's voice, speaking directly to the employee ("you").
- Use ONLY facts in the manager's notes and previous reviews. Never invent projects, numbers, dates or events.
- The comment must agree with the scores: name concrete strengths for 4–5, and for any 1–2 state the problem plainly plus one clear expectation for next month.
- If a previous review raised an issue, say whether it improved or persists, when the notes or scores show it.
- 70–140 words. Plain sentences: no headings, bullet points, greeting or sign-off.
- Professional and respectful: describe behaviour and outcomes, never personality.

Return JSON: {"comment": string, "missing_evidence": string[]}
"missing_evidence" lists dimensions (by name) where the notes gave no specific example, so the manager knows what to add. Empty array if none.`;

  const user = `Employee: ${args.employeeName} (${args.employeeTitle})
Review month: ${monthLabel(args.month)}

Scores this month:
${scoreLines(args.scores)}

Manager's rough notes:
"""
${args.notes.trim() || "(no notes provided — write from scores and history only, and keep it short)"}
"""

Previous reviews (newest first):
${historyBlock(args.history, 3)}`;

  return chatJSON({ system, user, schema: draftResult, temperature: 0.5 });
}

// ---------------------------------------------------------------------------
// 2. Check a review before submit: score/comment mismatch, vagueness, fairness.
// ---------------------------------------------------------------------------

const issueType = z.enum(["score_mismatch", "vague", "not_actionable", "unfair_language", "unexplained_change"]);

export const checkResult = z.object({
  verdict: z.enum(["good", "needs_attention"]),
  issues: z
    .array(
      z.object({
        type: issueType,
        dimension: z.string().nullable().optional(),
        detail: z.string(),
        fix: z.string(),
      }),
    )
    .max(5),
  strength: z.string().optional().default(""),
});
export type CheckResult = z.infer<typeof checkResult>;

export async function checkReview(args: {
  employeeName: string;
  scores: Scores;
  comment: string;
  history: Review[];
}): Promise<CheckResult & { swings: string[] }> {
  const previous = args.history[0] ?? null;
  const swings = largeSwings(args.scores, previous);

  const system = `You review a manager's performance-review draft BEFORE it is sent to an employee. Your job is to catch problems that make reviews unfair or useless. Do not rewrite the review.

Flag only real problems, using these types:
- "score_mismatch": the comment's tone about a dimension contradicts its score (e.g. praises attendance but scores it 2, or criticises teamwork but scores it 5).
- "vague": no concrete behaviour or example; generic phrases like "good job", "needs to improve" with nothing specific.
- "not_actionable": a dimension scored 1–2 without a clear expectation of what to do differently.
- "unfair_language": comments on personality, appearance, age, gender, family, health, religion or other personal traits; sarcasm; absolute words ("always", "never") used as criticism.
- "unexplained_change": a score moved 2+ points since last month (listed under FACTS) and the comment does not explain why.

Do not flag grammar, style or length on their own. If the review is specific, consistent and fair, return verdict "good" with no issues.

Return JSON: {"verdict": "good" | "needs_attention", "issues": [{"type", "dimension": string | null, "detail": "what is wrong, quoting the phrase if any (max 25 words)", "fix": "a concrete suggestion (max 25 words)"}], "strength": "one thing this review does well (max 15 words)"}`;

  const user = `Employee: ${args.employeeName}

Scores:
${scoreLines(args.scores)}

Comment draft:
"""
${args.comment.trim()}
"""

FACTS (computed, reliable):
${swings.length ? swings.map((s) => `- ${s}`).join("\n") : "- No large score changes since last month."}

Previous review for context:
${historyBlock(args.history, 1)}`;

  const result = await chatJSON({ system, user, schema: checkResult, temperature: 0.1 });
  // Keep verdict consistent with the issue list.
  return { ...result, verdict: result.issues.length ? "needs_attention" : "good", swings };
}

/** Cheap checks that run even when the AI is unavailable. */
export function basicReviewChecks(scores: Scores, comment: string, history: Review[]): CheckResult["issues"] {
  const issues: CheckResult["issues"] = [];
  const words = comment.trim().split(/\s+/).filter(Boolean).length;
  if (words < 15) {
    issues.push({
      type: "vague",
      dimension: null,
      detail: `The comment is only ${words} words — too short to explain three scores.`,
      fix: "Add one specific example per dimension, especially for the lowest score.",
    });
  }
  for (const s of largeSwings(scores, history[0] ?? null)) {
    issues.push({
      type: "unexplained_change",
      dimension: null,
      detail: s + ".",
      fix: "Make sure the comment explains what changed.",
    });
  }
  return issues;
}

// ---------------------------------------------------------------------------
// 3. Growth summary across an employee's history (for the employee, and for
//    the manager preparing a 1:1). Trends are computed here; the model narrates.
// ---------------------------------------------------------------------------

export const summaryResult = z.object({
  headline: z.string(),
  improving: z.array(z.string()).max(3),
  watch: z.array(z.string()).max(3),
  recurring_feedback: z.string().default(""),
  focus: z.object({
    title: z.string(),
    why: z.string(),
    try_this: z.string(),
  }),
});
export type SummaryResult = z.infer<typeof summaryResult>;

export function summarySourceHash(reviews: Review[]): string {
  const key = reviews.map((r) => `${r.id}:${r.updated_at}`).sort().join("|");
  return createHash("sha256").update(key).digest("hex");
}

export async function summarizeGrowth(args: {
  employeeName: string;
  employeeTitle: string;
  reviewsNewestFirst: Review[];
}): Promise<SummaryResult> {
  const asc = [...args.reviewsNewestFirst].reverse();
  const stats = dimensionStats(asc);
  const statLines = stats
    .map(
      (s) =>
        `- ${s.label}: latest ${s.latest}${s.previous !== null ? ` (previous ${s.previous})` : ""}, average ${s.average}, change since first review ${s.changeOverPeriod >= 0 ? "+" : ""}${s.changeOverPeriod}`,
    )
    .join("\n");
  const overallLine = asc.map((r) => `${monthLabel(r.review_month, "short")}: ${overall(r)}`).join(", ");

  const system = `You write a short growth summary for an employee, based only on their monthly performance reviews. The reader is the employee.

Rules:
- Ground every statement in the reviews or the computed stats. Never invent events or numbers.
- "improving": things that clearly got better (cite the score change or the manager's words).
- "watch": things that slipped or that the manager raised more than once.
- "recurring_feedback": a theme the manager repeated across several months, or "" if there is none.
- "focus": the ONE thing that would most improve next month's review, with a concrete, doable action.
- Direct, supportive, specific. No corporate filler. Each list item max 22 words; headline max 14 words.

Return JSON: {"headline": string, "improving": string[], "watch": string[], "recurring_feedback": string, "focus": {"title": string, "why": string, "try_this": string}}`;

  const user = `Employee: ${args.employeeName} (${args.employeeTitle})
Reviews: ${asc.length}

COMPUTED STATS (reliable):
${statLines}
Overall by month: ${overallLine}

All reviews (newest first):
${historyBlock(args.reviewsNewestFirst, 12)}`;

  return chatJSON({ system, user, schema: summaryResult, temperature: 0.3 });
}
