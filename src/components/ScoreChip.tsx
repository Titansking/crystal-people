import { DIMENSIONS, type DimensionKey } from "@/lib/review-utils";

const dot: Record<DimensionKey, string> = {
  output_quality: "bg-s-quality",
  attendance: "bg-s-attendance",
  teamwork: "bg-s-teamwork",
};

export function scoreTone(score: number): string {
  if (score >= 4) return "text-good";
  if (score <= 2) return "text-bad";
  return "text-ink";
}

export function ScoreChips({ scores }: { scores: Record<DimensionKey, number> }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {DIMENSIONS.map((d) => (
        <span
          key={d.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-xs"
        >
          <span className={`h-2 w-2 rounded-full ${dot[d.key]}`} aria-hidden />
          <span className="text-ink-2">{d.short}</span>
          <span className={`font-semibold tabular-nums ${scoreTone(scores[d.key])}`}>{scores[d.key]}</span>
        </span>
      ))}
    </div>
  );
}

export function OverallBadge({ value }: { value: number }) {
  return (
    <span className={`text-sm font-semibold tabular-nums ${scoreTone(Math.round(value))}`}>
      {value.toFixed(1)}
      <span className="font-normal text-ink-3">/5</span>
    </span>
  );
}
