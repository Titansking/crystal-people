import { z } from "zod";
import { AiUnavailableError } from "@/lib/ai";
import { basicReviewChecks, checkReview } from "@/lib/ai-features";
import { listReviewsFor } from "@/lib/reviews";
import { isValidMonthKey } from "@/lib/review-utils";
import { errorResponse, HttpError, requireRole } from "@/lib/session";
import { findUser } from "@/lib/users";

const score = z.number().int().min(1).max(5);
const body = z.object({
  employeeId: z.string(),
  month: z.string().refine(isValidMonthKey),
  scores: z.object({ output_quality: score, attendance: score, teamwork: score }),
  comment: z.string().max(4000),
});

export async function POST(req: Request) {
  let fallback: { issues: ReturnType<typeof basicReviewChecks> } | null = null;
  try {
    await requireRole("manager");
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, "Invalid request");
    const employee = findUser(parsed.data.employeeId);
    if (!employee || employee.role !== "employee") throw new HttpError(400, "Unknown employee");

    const history = (await listReviewsFor(employee.id)).filter((r) => r.review_month < parsed.data.month);
    fallback = { issues: basicReviewChecks(parsed.data.scores, parsed.data.comment, history) };

    const result = await checkReview({
      employeeName: employee.name,
      scores: parsed.data.scores,
      comment: parsed.data.comment,
      history,
    });
    return Response.json({ ...result, source: "ai" });
  } catch (err) {
    if (err instanceof AiUnavailableError) {
      // Degrade to rule-based checks so the manager is never blocked by the AI.
      const issues = fallback?.issues ?? [];
      return Response.json({
        verdict: issues.length ? "needs_attention" : "good",
        issues,
        strength: "",
        source: "rules",
        notice: `AI check unavailable (${err.message}). Showing basic checks only.`,
      });
    }
    return errorResponse(err);
  }
}
