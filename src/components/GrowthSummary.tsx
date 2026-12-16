"use client";

import { useCallback, useEffect, useState } from "react";
import { AiBadge } from "./AiBadge";

interface Summary {
  headline: string;
  improving: string[];
  watch: string[];
  recurring_feedback: string;
  focus: { title: string; why: string; try_this: string };
}

type State =
  | { kind: "loading" }
  | { kind: "ready"; summary: Summary; generatedAt?: string }
  | { kind: "empty"; reason: string }
  | { kind: "error"; message: string };

export function GrowthSummary({
  employeeId,
  audience,
  reviewCount,
  autoLoad = true,
}: {
  employeeId: string;
  audience: "employee" | "manager";
  /** Changes when reviews change, so the card refreshes after a new submission. */
  reviewCount: number;
  /** Managers click through many employees, so they generate on demand to save AI quota. */
  autoLoad?: boolean;
}) {
  const [state, setState] = useState<State | { kind: "idle" }>(autoLoad ? { kind: "loading" } : { kind: "idle" });

  const fetchSummary = useCallback(
    async (refresh: boolean): Promise<State> => {
      try {
        const res = await fetch("/api/ai/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ employeeId, refresh }),
        });
        const data = await res.json();
        if (!res.ok) return { kind: "error", message: data.error ?? "Summary unavailable" };
        if (!data.summary) return { kind: "empty", reason: data.reason };
        return { kind: "ready", summary: data.summary, generatedAt: data.generatedAt };
      } catch {
        return { kind: "error", message: "Network error" };
      }
    },
    [employeeId],
  );

  function load(refresh = false) {
    setState({ kind: "loading" });
    void fetchSummary(refresh).then(setState);
  }

  useEffect(() => {
    if (!autoLoad) return;
    let cancelled = false;
    void fetchSummary(false).then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchSummary, reviewCount, autoLoad]);

  return (
    <section className="rounded-xl border border-line bg-card p-5" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AiBadge />
          <h2 className="text-sm font-semibold">
            {audience === "employee" ? "Your growth summary" : "Growth summary · for your 1:1"}
          </h2>
        </div>
        {state.kind === "ready" && (
          <button type="button" onClick={() => load(true)} className="text-xs text-ink-3 hover:text-ink">
            Regenerate
          </button>
        )}
      </div>

      {state.kind === "idle" && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-ink-3">Trends, recurring feedback and one focus area, from all past reviews.</p>
          <button
            type="button"
            onClick={() => load()}
            className="shrink-0 rounded-md border border-ai/30 bg-ai-soft px-3 py-1.5 text-xs font-medium text-ai hover:border-ai"
          >
            Generate
          </button>
        </div>
      )}

      {state.kind === "loading" && (
        <div className="mt-4 space-y-2" aria-label="Loading summary">
          {[90, 75, 82].map((w) => (
            <div key={w} className="h-3 animate-pulse rounded bg-line" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}

      {state.kind === "empty" && <p className="mt-3 text-sm text-ink-3">{state.reason}</p>}

      {state.kind === "error" && (
        <div className="mt-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-ink-3">AI summary unavailable: {state.message}</span>
          <button type="button" onClick={() => load()} className="text-xs font-medium text-ai">
            Retry
          </button>
        </div>
      )}

      {state.kind === "ready" && (
        <div className="mt-4 space-y-4">
          <p className="text-lg font-medium leading-snug">{state.summary.headline}</p>

          <div className="rounded-lg bg-ai-soft p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-ai">Focus next month</div>
            <div className="mt-1 font-medium">{state.summary.focus.title}</div>
            <p className="mt-1 text-sm text-ink-2">{state.summary.focus.why}</p>
            <p className="mt-2 text-sm">
              <span className="font-medium">Try this: </span>
              {state.summary.focus.try_this}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <List title="Improving" tone="text-good" items={state.summary.improving} empty="No clear upward trend yet." />
            <List title="Watch" tone="text-warn" items={state.summary.watch} empty="Nothing slipping." />
          </div>

          {state.summary.recurring_feedback && (
            <p className="text-sm text-ink-2">
              <span className="font-medium text-ink">Recurring feedback: </span>
              {state.summary.recurring_feedback}
            </p>
          )}
          <p className="text-[11px] text-ink-3">
            {audience === "employee"
              ? "Generated from your manager's reviews. The scores and comments are the source of truth."
              : "Generated from this employee's reviews. The scores and comments are the source of truth."}
          </p>
        </div>
      )}
    </section>
  );
}

function List({ title, tone, items, empty }: { title: string; tone: string; items: string[]; empty: string }) {
  return (
    <div>
      <div className={`text-xs font-semibold uppercase tracking-wider ${tone}`}>{title}</div>
      {items.length ? (
        <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
          {items.map((t) => (
            <li key={t} className="flex gap-2">
              <span className="text-ink-3" aria-hidden>
                –
              </span>
              {t}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-3">{empty}</p>
      )}
    </div>
  );
}
