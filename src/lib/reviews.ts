import "server-only";
import { db } from "./supabase";
import type { Review } from "./review-utils";

const COLUMNS =
  "id, employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at, updated_at";

export async function listAllReviews(): Promise<Review[]> {
  const { data, error } = await db()
    .from("reviews")
    .select(COLUMNS)
    .order("review_month", { ascending: false });
  if (error) throw new Error(`Failed to load reviews: ${error.message}`);
  return data as Review[];
}

/** Newest first. */
export async function listReviewsFor(employeeId: string): Promise<Review[]> {
  const { data, error } = await db()
    .from("reviews")
    .select(COLUMNS)
    .eq("employee_id", employeeId)
    .order("review_month", { ascending: false });
  if (error) throw new Error(`Failed to load reviews: ${error.message}`);
  return data as Review[];
}

export interface ReviewInput {
  employee_id: string;
  manager_id: string;
  review_month: string;
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
}

/** One row per employee per month: re-submitting the same month updates that row. */
export async function upsertReview(input: ReviewInput): Promise<Review> {
  const { data, error } = await db()
    .from("reviews")
    .upsert({ ...input, updated_at: new Date().toISOString() }, { onConflict: "employee_id,review_month" })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(`Failed to save review: ${error.message}`);
  return data as Review;
}
