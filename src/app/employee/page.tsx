import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { GrowthSummary } from "@/components/GrowthSummary";
import { scoreTone } from "@/components/ScoreChip";
import { SetupNotice } from "@/components/SetupNotice";
import { Timeline } from "@/components/Timeline";
import { TrendChart } from "@/components/TrendChart";
import { listReviewsFor } from "@/lib/reviews";
import { DIMENSIONS, monthLabel, overall } from "@/lib/review-utils";
import { getSessionUser } from "@/lib/session";
import { isDbConfigured } from "@/lib/supabase";

export default async function EmployeePage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "employee") redirect("/manager");
  if (!isDbConfigured()) return <SetupNotice />;

  const reviews = await listReviewsFor(user.id); // newest first
  const latest = reviews[0];
  const previous = reviews[1];
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-ink-3">
              {user.title} · {user.team}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Hi {firstName}, here&apos;s your progress</h1>
          </div>
          {latest && <p className="text-sm text-ink-3">Latest review: {monthLabel(latest.review_month)}</p>}
        </div>

        {!latest ? (
          <div className="mt-10 rounded-xl border border-dashed border-line bg-card p-10 text-center">
            <h2 className="font-semibold">No reviews yet</h2>
            <p className="mt-1 text-sm text-ink-3">Your monthly check-ins will appear here once your manager submits one.</p>
          </div>
        ) : (
          <>
            <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Latest scores">
              <Stat label="Overall" value={overall(latest)} prev={previous ? overall(previous) : null} decimals={1} />
              {DIMENSIONS.map((d) => (
                <Stat key={d.key} label={d.label} value={latest[d.key]} prev={previous ? previous[d.key] : null} />
              ))}
            </section>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-6">
                {reviews.length >= 2 && (
                  <section className="rounded-xl border border-line bg-card p-5">
                    <h2 className="mb-4 text-sm font-semibold">Score trend</h2>
                    <TrendChart reviews={reviews} />
                  </section>
                )}
                <section>
                  <h2 className="mb-4 text-sm font-semibold">Review timeline</h2>
                  <Timeline reviews={reviews} />
                </section>
              </div>
              <aside className="order-first lg:order-none lg:sticky lg:top-20 lg:self-start">
                <GrowthSummary employeeId={user.id} audience="employee" reviewCount={reviews.length} />
              </aside>
            </div>
          </>
        )}
      </main>
    </>
  );
}

function Stat({ label, value, prev, decimals = 0 }: { label: string; value: number; prev: number | null; decimals?: number }) {
  const delta = prev === null ? null : Math.round((value - prev) * 10) / 10;
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="text-xs text-ink-3">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`text-2xl font-semibold tabular-nums ${scoreTone(Math.round(value))}`}>{value.toFixed(decimals)}</span>
        <span className="text-xs text-ink-3">/5</span>
        {delta !== null && (
          <span className={`ml-auto text-xs tabular-nums ${delta > 0 ? "text-good" : delta < 0 ? "text-bad" : "text-ink-3"}`}>
            {delta > 0 ? "▲" : delta < 0 ? "▼" : "–"} {delta === 0 ? "same" : Math.abs(delta).toFixed(decimals)} vs last
          </span>
        )}
      </div>
    </div>
  );
}
