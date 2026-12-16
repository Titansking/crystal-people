"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DIMENSIONS, monthLabel, overall, shiftMonth, type Review } from "@/lib/review-utils";
import type { User } from "@/lib/users";
import { Avatar } from "./Avatar";
import { GrowthSummary } from "./GrowthSummary";
import { ReviewForm } from "./ReviewForm";
import { OverallBadge, scoreTone } from "./ScoreChip";
import { Timeline } from "./Timeline";
import { TrendChart } from "./TrendChart";

type Filter = "all" | "pending" | "done";

export function ManagerDashboard({
  employees,
  initialReviews,
  currentMonth,
}: {
  employees: User[];
  initialReviews: Review[];
  currentMonth: string;
}) {
  const router = useRouter();
  const [reviews, setReviews] = useState(initialReviews);
  const [month, setMonth] = useState(currentMonth);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const byEmployee = useMemo(() => {
    const map = new Map<string, Review[]>();
    for (const r of [...reviews].sort((a, b) => b.review_month.localeCompare(a.review_month))) {
      map.set(r.employee_id, [...(map.get(r.employee_id) ?? []), r]);
    }
    return map;
  }, [reviews]);

  const reviewFor = (employeeId: string, m: string) =>
    byEmployee.get(employeeId)?.find((r) => r.review_month === m) ?? null;

  const [selectedId, setSelectedId] = useState<string>(
    () => employees.find((e) => !reviewFor(e.id, currentMonth))?.id ?? employees[0].id,
  );

  const monthReviews = employees.map((e) => reviewFor(e.id, month)).filter((r): r is Review => r !== null);
  const done = monthReviews.length;
  const teamAvg = done ? monthReviews.reduce((a, r) => a + overall(r), 0) / done : null;
  const dimAvgs = DIMENSIONS.map((d) => ({
    ...d,
    avg: done ? monthReviews.reduce((a, r) => a + r[d.key], 0) / done : null,
  }));
  const weakest = done ? dimAvgs.reduce((a, b) => (b.avg! < a.avg! ? b : a)) : null;
  const atRisk = monthReviews.filter((r) => overall(r) <= 2.5).length;

  const visible = employees.filter((e) => {
    const isDone = Boolean(reviewFor(e.id, month));
    if (filter === "pending" && isDone) return false;
    if (filter === "done" && !isDone) return false;
    const q = query.trim().toLowerCase();
    return !q || `${e.name} ${e.title} ${e.team}`.toLowerCase().includes(q);
  });

  const selected = employees.find((e) => e.id === selectedId) ?? employees[0];
  const selectedHistory = byEmployee.get(selected.id) ?? [];
  const existing = reviewFor(selected.id, month);
  const previous = selectedHistory.find((r) => r.review_month < month) ?? null;
  const nextPending = employees.find((e) => e.id !== selected.id && !reviewFor(e.id, month));

  const monthOptions = Array.from({ length: 12 }, (_, i) => shiftMonth(currentMonth, -i));

  function handleSaved(review: Review) {
    setReviews((rs) => [...rs.filter((r) => r.id !== review.id), review]);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Title + month */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">Monthly check-ins</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Team reviews · {monthLabel(month)}</h1>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ink-3">Review month</span>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-md border border-line bg-card px-3 py-1.5 text-sm"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Month summary">
        <Kpi label="Completed">
          <span className="text-2xl font-semibold tabular-nums">{done}</span>
          <span className="text-sm text-ink-3">/ {employees.length}</span>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-ink" style={{ width: `${(done / employees.length) * 100}%` }} />
          </div>
        </Kpi>
        <Kpi label="Team average">
          {teamAvg === null ? (
            <span className="text-2xl font-semibold text-ink-3">–</span>
          ) : (
            <>
              <span className={`text-2xl font-semibold tabular-nums ${scoreTone(Math.round(teamAvg))}`}>{teamAvg.toFixed(1)}</span>
              <span className="text-sm text-ink-3">/5</span>
            </>
          )}
        </Kpi>
        <Kpi label="Weakest dimension">
          {weakest ? (
            <>
              <span className="text-lg font-semibold">{weakest.label}</span>
              <span className="text-sm tabular-nums text-ink-3">avg {weakest.avg!.toFixed(1)}</span>
            </>
          ) : (
            <span className="text-2xl font-semibold text-ink-3">–</span>
          )}
        </Kpi>
        <Kpi label="Needs support (≤ 2.5)">
          <span className={`text-2xl font-semibold tabular-nums ${atRisk ? "text-bad" : ""}`}>{atRisk}</span>
          <span className="text-sm text-ink-3">people</span>
        </Kpi>
      </section>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Team list */}
        <aside className="rounded-xl border border-line bg-card lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-hidden lg:flex lg:flex-col">
          <div className="space-y-2 border-b border-line p-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team"
              aria-label="Search team"
              className="w-full rounded-md border border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-ink-3"
            />
            <div className="flex gap-1 text-xs" role="tablist">
              {(["all", "pending", "done"] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={`flex-1 rounded-md px-2 py-1 font-medium capitalize ${filter === f ? "bg-ink text-white" : "text-ink-2 hover:bg-paper"}`}
                >
                  {f === "all" ? `All ${employees.length}` : f === "pending" ? `Pending ${employees.length - done}` : `Done ${done}`}
                </button>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-line overflow-y-auto">
            {visible.map((e) => {
              const r = reviewFor(e.id, month);
              const active = e.id === selected.id;
              return (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(e.id)}
                    aria-current={active}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${active ? "bg-paper" : "hover:bg-paper/60"}`}
                  >
                    <Avatar name={e.name} />
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm ${active ? "font-semibold" : "font-medium"}`}>{e.name}</div>
                      <div className="truncate text-xs text-ink-3">{e.title}</div>
                    </div>
                    {r ? (
                      <OverallBadge value={overall(r)} />
                    ) : (
                      <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn">Pending</span>
                    )}
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && <li className="p-4 text-sm text-ink-3">Nobody here.</li>}
          </ul>
        </aside>

        {/* Selected employee */}
        <section className="min-w-0 space-y-6">
          <div className="rounded-xl border border-line bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex items-center gap-3">
                <Avatar name={selected.name} size={44} />
                <div>
                  <h2 className="text-lg font-semibold">{selected.name}</h2>
                  <p className="text-sm text-ink-3">
                    {selected.title} · {selected.team}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-ink-3">{monthLabel(month)}</span>
                {existing ? (
                  <span className="rounded-full bg-good-soft px-2 py-0.5 text-xs font-medium text-good">Reviewed</span>
                ) : (
                  <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">Pending</span>
                )}
              </div>
            </div>
            <div className="pt-5">
              <ReviewForm
                key={`${selected.id}-${month}`}
                employee={selected}
                month={month}
                existing={existing}
                previous={previous}
                onSaved={handleSaved}
              />
              {existing && nextPending && (
                <div className="mt-4 text-right">
                  <button
                    type="button"
                    onClick={() => setSelectedId(nextPending.id)}
                    className="text-sm font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
                  >
                    Next pending: {nextPending.name} →
                  </button>
                </div>
              )}
            </div>
          </div>

          <GrowthSummary
            key={selected.id}
            employeeId={selected.id}
            audience="manager"
            reviewCount={selectedHistory.length}
            autoLoad={false}
          />

          {selectedHistory.length >= 2 && (
            <div className="rounded-xl border border-line bg-card p-5">
              <h3 className="mb-4 text-sm font-semibold">{selected.name.split(" ")[0]}&apos;s trend</h3>
              <TrendChart reviews={selectedHistory} />
            </div>
          )}

          <div>
            <h3 className="mb-4 text-sm font-semibold">Past reviews</h3>
            <Timeline reviews={selectedHistory} compact />
          </div>
        </section>
      </div>
    </div>
  );
}

function Kpi({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="text-xs text-ink-3">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-1.5">{children}</div>
    </div>
  );
}
