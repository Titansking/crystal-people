// Shared (client + server) review types and pure helpers.

export const DIMENSIONS = [
  {
    key: "output_quality",
    label: "Output Quality",
    short: "Quality",
    hint: "Accuracy, completeness and standard of work delivered.",
  },
  {
    key: "attendance",
    label: "Attendance",
    short: "Attendance",
    hint: "Punctuality, availability and reliability of presence.",
  },
  {
    key: "teamwork",
    label: "Teamwork",
    short: "Teamwork",
    hint: "Collaboration, communication and support for colleagues.",
  },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

export const SCORE_LABELS: Record<number, string> = {
  1: "Needs significant improvement",
  2: "Below expectations",
  3: "Meets expectations",
  4: "Exceeds expectations",
  5: "Outstanding",
};

export interface Review {
  id: string;
  employee_id: string;
  manager_id: string;
  review_month: string; // YYYY-MM-01
  output_quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export type Scores = Record<DimensionKey, number>;

export function overall(r: Scores): number {
  return Math.round(((r.output_quality + r.attendance + r.teamwork) / 3) * 10) / 10;
}

/** "2026-12-01" for the month containing `d` (UTC). */
export function monthKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  return monthKey(new Date(Date.UTC(y, m - 1 + delta, 1)));
}

export function monthLabel(key: string, style: "long" | "short" = "long"): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", {
    month: style,
    year: "numeric",
    timeZone: "UTC",
  });
}

export function isValidMonthKey(key: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])-01$/.test(key);
}

/** Per-dimension trend facts, computed deterministically so the AI narrates numbers it did not invent. */
export interface DimensionStats {
  key: DimensionKey;
  label: string;
  latest: number;
  previous: number | null;
  average: number;
  changeOverPeriod: number; // latest minus first in the window
}

export function dimensionStats(reviewsAsc: Review[]): DimensionStats[] {
  if (reviewsAsc.length === 0) return [];
  const last = reviewsAsc[reviewsAsc.length - 1];
  const prev = reviewsAsc.length > 1 ? reviewsAsc[reviewsAsc.length - 2] : null;
  const first = reviewsAsc[0];
  return DIMENSIONS.map((d) => {
    const values = reviewsAsc.map((r) => r[d.key]);
    return {
      key: d.key,
      label: d.label,
      latest: last[d.key],
      previous: prev ? prev[d.key] : null,
      average: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
      changeOverPeriod: last[d.key] - first[d.key],
    };
  });
}

/** Score swings of 2+ points vs the previous review: these deserve an explanation in the comment. */
export function largeSwings(current: Scores, previous: Review | null): string[] {
  if (!previous) return [];
  return DIMENSIONS.flatMap((d) => {
    const diff = current[d.key] - previous[d.key];
    return Math.abs(diff) >= 2
      ? [`${d.label} moved from ${previous[d.key]} to ${current[d.key]} since ${monthLabel(previous.review_month)}`]
      : [];
  });
}
