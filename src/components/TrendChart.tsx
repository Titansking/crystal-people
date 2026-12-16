"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DIMENSIONS, monthLabel, type Review } from "@/lib/review-utils";

const COLORS = { output_quality: "#257de0", attendance: "#f47230", teamwork: "#00b894" } as const;

export function TrendChart({ reviews }: { reviews: Review[] }) {
  const data = [...reviews]
    .sort((a, b) => a.review_month.localeCompare(b.review_month))
    .map((r) => ({
      month: monthLabel(r.review_month, "short"),
      output_quality: r.output_quality,
      attendance: r.attendance,
      teamwork: r.teamwork,
    }));

  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap gap-4 text-xs text-ink-2">
        {DIMENSIONS.map((d) => (
          <span key={d.key} className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: COLORS[d.key] }} aria-hidden />
            {d.label}
          </span>
        ))}
      </figcaption>
      <div className="h-56 w-full" role="img" aria-label="Monthly scores by dimension, see timeline below for exact values">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -24 }}>
            <CartesianGrid stroke="#ece9e2" vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#8d8b84" }} />
            <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#8d8b84" }} />
            <Tooltip
              cursor={{ stroke: "#c9c5bb", strokeDasharray: "3 3" }}
              contentStyle={{ borderRadius: 8, border: "1px solid #e6e3dc", fontSize: 12, color: "#1b1b19" }}
              itemStyle={{ color: "#1b1b19" }}
            />
            {DIMENSIONS.map((d) => (
              <Line
                key={d.key}
                type="monotone"
                dataKey={d.key}
                name={d.label}
                stroke={COLORS[d.key]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, fill: "#fff" }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
