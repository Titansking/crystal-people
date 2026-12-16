import { monthLabel, overall, type Review } from "@/lib/review-utils";
import { findUser } from "@/lib/users";
import { OverallBadge, ScoreChips } from "./ScoreChip";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function Timeline({ reviews, compact = false }: { reviews: Review[]; compact?: boolean }) {
  if (reviews.length === 0) {
    return <p className="text-sm text-ink-3">No reviews yet.</p>;
  }
  return (
    <ol className="relative space-y-6 border-l border-line pl-6">
      {reviews.map((r, i) => {
        const prev = reviews[i + 1];
        const delta = prev ? Math.round((overall(r) - overall(prev)) * 10) / 10 : null;
        return (
          <li key={r.id} className="relative">
            <span
              className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-paper ${i === 0 ? "bg-ink" : "bg-ink-3"}`}
              aria-hidden
            />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">{monthLabel(r.review_month)}</h3>
              <div className="flex items-baseline gap-2 text-sm">
                <span className="text-ink-3">Overall</span>
                <OverallBadge value={overall(r)} />
                {delta !== null && delta !== 0 && (
                  <span className={`text-xs tabular-nums ${delta > 0 ? "text-good" : "text-bad"}`}>
                    {delta > 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-2">
              <ScoreChips scores={r} />
            </div>
            <blockquote
              className={`mt-3 rounded-lg border border-line bg-card p-4 text-sm leading-relaxed text-ink-2 ${compact ? "line-clamp-3" : ""}`}
            >
              {r.comment}
            </blockquote>
            <p className="mt-2 text-xs text-ink-3">
              Reviewed by {findUser(r.manager_id)?.name ?? "Manager"} · {formatDate(r.updated_at)}
              {r.updated_at !== r.created_at && new Date(r.updated_at).getTime() - new Date(r.created_at).getTime() > 60_000
                ? " (edited)"
                : ""}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
