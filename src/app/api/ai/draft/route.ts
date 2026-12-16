import { z } from "zod";
import { AiUnavailableError } from "@/lib/ai";
import { draftComment } from "@/lib/ai-features";
import { listReviewsFor } from "@/lib/reviews";
import { isValidMonthKey } from "@/lib/review-utils";
import { errorResponse, HttpError, requireRole } from "@/lib/session";
import { findUser } from "@/lib/users";

const score = z.number().int().min(1).max(5);
const body = z.object({
  employeeId: z.string(),
  month: z.string().refine(isValidMonthKey),
  scores: z.object({ output_quality: score, attendance: score, teamwork: score }),
  notes: z.string().max(2000).default(""),
});

export async function POST(req: Request) {
  try {
    await requireRole("manager");
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, "Set all three scores first");
    const employee = findUser(parsed.data.employeeId);
    if (!employee || employee.role !== "employee") throw new HttpError(400, "Unknown employee");

    // Only earlier months count as history (not the one being written).
    const history = (await listReviewsFor(employee.id)).filter((r) => r.review_month < parsed.data.month);
    const result = await draftComment({
      employeeName: employee.name,
      employeeTitle: employee.title,
      month: parsed.data.month,
      scores: parsed.data.scores,
      notes: parsed.data.notes,
      history,
    });
    return Response.json(result);
  } catch (err) {
    if (err instanceof AiUnavailableError) return Response.json({ error: err.message }, { status: 503 });
    return errorResponse(err);
  }
}
