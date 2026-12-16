import { z } from "zod";
import { errorResponse, HttpError, requireRole } from "@/lib/session";
import { upsertReview } from "@/lib/reviews";
import { isValidMonthKey, monthKey } from "@/lib/review-utils";
import { findUser } from "@/lib/users";

const score = z.number().int().min(1).max(5);
const body = z.object({
  employeeId: z.string(),
  month: z.string().refine(isValidMonthKey, "Invalid month"),
  output_quality: score,
  attendance: score,
  teamwork: score,
  comment: z.string().trim().min(10, "Comment must be at least 10 characters").max(4000),
});

export async function POST(req: Request) {
  try {
    const manager = await requireRole("manager");
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid review");
    const { employeeId, month, ...rest } = parsed.data;

    const employee = findUser(employeeId);
    if (!employee || employee.role !== "employee") throw new HttpError(400, "Unknown employee");
    if (month > monthKey()) throw new HttpError(400, "Cannot review a future month");

    const review = await upsertReview({
      employee_id: employee.id,
      manager_id: manager.id,
      review_month: month,
      ...rest,
    });
    return Response.json({ review });
  } catch (err) {
    return errorResponse(err);
  }
}
