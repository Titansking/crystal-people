"use client";

import { useState } from "react";
import { DIMENSIONS, SCORE_LABELS, monthLabel, type DimensionKey, type Review } from "@/lib/review-utils";
import type { User } from "@/lib/users";
import { AiBadge } from "./AiBadge";

type Scores = Record<DimensionKey, number | null>;

interface Issue {
  type: string;
  dimension?: string | null;
  detail: string;
  fix: string;
}
interface CheckResult {
  verdict: "good" | "needs_attention";
  issues: Issue[];
  strength?: string;
  source: "ai" | "rules";
  notice?: string;
}

const ISSUE_LABEL: Record<string, string> = {
  score_mismatch: "Score doesn't match comment",
  vague: "Too vague",
  not_actionable: "No clear next step",
  unfair_language: "Language to reconsider",
  unexplained_change: "Big change not explained",
};

async function postJSON<T>(url: string, body: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "Unexpected response" }));
  return { ok: res.ok, data };
}

export function ReviewForm({
  employee,
  month,
  existing,
  previous,
  onSaved,
}: {
  employee: User;
  month: string;
  existing: Review | null;
  previous: Review | null;
  onSaved: (review: Review) => void;
}) {
  const [scores, setScores] = useState<Scores>({
    output_quality: existing?.output_quality ?? null,
    attendance: existing?.attendance ?? null,
    teamwork: existing?.teamwork ?? null,
  });
  const [notes, setNotes] = useState("");
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [undoComment, setUndoComment] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const [busy, setBusy] = useState<"draft" | "check" | "save" | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const complete = DIMENSIONS.every((d) => scores[d.key] !== null);
  const fingerprint = JSON.stringify([scores, comment.trim()]);
  const checkIsFresh = check !== null && checkedText === fingerprint;
  const words = comment.trim() ? comment.trim().split(/\s+/).length : 0;

  function setScore(key: DimensionKey, value: number) {
    setScores((s) => ({ ...s, [key]: value }));
    setSaved(false);
  }

  async function draft() {
    if (!complete) return setError("Set all three scores first, so the draft can match them.");
    setBusy("draft");
    setError("");
    const { ok, data } = await postJSON<{ comment: string; missing_evidence: string[] }>("/api/ai/draft", {
      employeeId: employee.id,
      month,
      scores,
      notes,
    });
    setBusy(null);
    if (!ok) return setError(data.error ?? "Could not draft a comment");
    setUndoComment(comment);
    setComment(data.comment);
    setMissing(data.missing_evidence ?? []);
    setSaved(false);
  }

  async function runCheck(): Promise<CheckResult | null> {
    setBusy("check");
    setError("");
    const { ok, data } = await postJSON<CheckResult>("/api/ai/check", {
      employeeId: employee.id,
      month,
      scores,
      comment,
    });
    setBusy(null);
    if (!ok) {
      setError(data.error ?? "Check failed");
      return null;
    }
    setCheck(data);
    setCheckedText(fingerprint);
    return data;
  }

  async function save() {
    setBusy("save");
    setError("");
    const { ok, data } = await postJSON<{ review: Review }>("/api/reviews", {
      employeeId: employee.id,
      month,
      ...scores,
      comment: comment.trim(),
    });
    setBusy(null);
    if (!ok) return setError(data.error ?? "Could not save the review");
    setSaved(true);
    setCheck(null);
    onSaved(data.review);
  }

  /** Submit runs the AI check first; if it finds issues, the manager decides. */
  async function submit() {
    if (!complete) return setError("Score all three dimensions.");
    if (comment.trim().length < 10) return setError("Write a comment (at least 10 characters).");
    if (checkIsFresh) return save(); // already reviewed the check result → "Submit anyway"
    const result = await runCheck();
    if (result && result.verdict === "good") await save();
  }

  return (
    <div className="space-y-6">
      {existing && !saved && (
        <p className="rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink-2">
          A review for {monthLabel(month)} already exists. Submitting again updates it.
        </p>
      )}

      {/* Scores */}
      <fieldset className="space-y-4">
        <legend className="mb-1 text-sm font-semibold">Scores</legend>
        {DIMENSIONS.map((d) => (
          <div key={d.key}>
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="text-sm font-medium">{d.label}</span>
                <span className="ml-2 hidden text-xs text-ink-3 sm:inline">{d.hint}</span>
              </div>
              {previous && <span className="text-xs text-ink-3">Last: {previous[d.key]}</span>}
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={d.label}>
              {[1, 2, 3, 4, 5].map((n) => {
                const active = scores[d.key] === n;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={SCORE_LABELS[n]}
                    onClick={() => setScore(d.key, n)}
                    className={`rounded-md border py-2 text-sm font-semibold tabular-nums transition ${
                      active
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-card text-ink-2 hover:border-ink-3"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
            <div className="mt-1 h-4 text-xs text-ink-3">{scores[d.key] ? SCORE_LABELS[scores[d.key]!] : ""}</div>
          </div>
        ))}
      </fieldset>

      {/* AI drafting */}
      <div className="rounded-xl border border-ai/20 bg-ai-soft/50 p-4">
        <div className="flex items-center gap-2">
          <AiBadge label="AI draft" />
          <label htmlFor="notes" className="text-sm font-medium">
            Quick notes
          </label>
        </div>
        <p className="mt-1 text-xs text-ink-2">
          Jot down what happened this month in your own words. AI turns it into a clear, specific comment that matches your scores.
        </p>
        <textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="e.g. closed Q3 audit 2 days early, late 3x first week, helped new hire with SAP"
          className="mt-3 w-full resize-y rounded-md border border-line bg-card px-3 py-2 text-sm outline-none focus:border-ai"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-ink-3">Uses only your notes, the scores and past reviews.</span>
          <button
            type="button"
            onClick={draft}
            disabled={busy !== null}
            className="rounded-md bg-ai px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy === "draft" ? "Drafting…" : comment.trim() ? "Redraft comment" : "Draft comment"}
          </button>
        </div>
      </div>

      {/* Comment */}
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="comment" className="text-sm font-semibold">
            Comment to {employee.name.split(" ")[0]}
          </label>
          <span className="text-xs tabular-nums text-ink-3">{words} words</span>
        </div>
        <textarea
          id="comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setSaved(false);
          }}
          rows={7}
          placeholder="Write feedback with specific examples, or draft it from notes above."
          className="mt-2 w-full resize-y rounded-md border border-line bg-card px-3 py-2 text-sm leading-relaxed outline-none focus:border-ink-3"
        />
        {undoComment !== null && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
            <span>AI draft inserted. Edit it freely, as it goes out under your name.</span>
            <button
              type="button"
              className="font-medium text-ink-2 underline"
              onClick={() => {
                setComment(undoComment);
                setUndoComment(null);
                setMissing([]);
              }}
            >
              Undo
            </button>
          </div>
        )}
        {missing.length > 0 && (
          <p className="mt-2 rounded-md bg-warn-soft px-3 py-2 text-xs text-warn">
            Your notes had no specific example for: <strong>{missing.join(", ")}</strong>. Consider adding one.
          </p>
        )}
      </div>

      {/* Check result */}
      {check && checkIsFresh && <CheckPanel check={check} />}

      {error && <p className="text-sm text-bad">{error}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        {saved && <span className="mr-auto text-sm font-medium text-good">✓ Review saved</span>}
        <button
          type="button"
          onClick={runCheck}
          disabled={busy !== null || !complete || !comment.trim()}
          className="rounded-md border border-line bg-card px-4 py-2 text-sm font-medium text-ink-2 hover:border-ink-3 disabled:opacity-50"
        >
          {busy === "check" ? "Checking…" : "Check with AI"}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={busy !== null}
          className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
        >
          {busy === "save"
            ? "Saving…"
            : busy === "check"
              ? "Checking…"
              : checkIsFresh && check?.verdict === "needs_attention"
                ? "Submit anyway"
                : existing
                  ? "Update review"
                  : "Submit review"}
        </button>
      </div>
    </div>
  );
}

function CheckPanel({ check }: { check: CheckResult }) {
  const good = check.verdict === "good";
  return (
    <div
      className={`rounded-xl border p-4 ${good ? "border-good/30 bg-good-soft" : "border-warn/30 bg-warn-soft"}`}
      role="status"
    >
      <div className="flex items-center gap-2">
        {check.source === "ai" ? <AiBadge label="AI check" /> : <span className="text-xs font-semibold text-ink-2">Basic check</span>}
        <span className={`text-sm font-semibold ${good ? "text-good" : "text-warn"}`}>
          {good ? "Looks fair and specific" : `${check.issues.length} thing${check.issues.length > 1 ? "s" : ""} to review before sending`}
        </span>
      </div>
      {check.notice && <p className="mt-2 text-xs text-ink-3">{check.notice}</p>}
      {check.issues.length > 0 && (
        <ul className="mt-3 space-y-3">
          {check.issues.map((i, idx) => (
            <li key={idx} className="text-sm">
              <div className="font-medium">
                {ISSUE_LABEL[i.type] ?? i.type}
                {i.dimension ? <span className="font-normal text-ink-3"> · {i.dimension.replace("_", " ")}</span> : null}
              </div>
              <p className="text-ink-2">{i.detail}</p>
              <p className="text-ink-2">
                <span className="font-medium text-ink">Suggestion: </span>
                {i.fix}
              </p>
            </li>
          ))}
        </ul>
      )}
      {check.strength && <p className="mt-3 text-xs text-ink-2">Done well: {check.strength}</p>}
      {!good && <p className="mt-3 text-xs text-ink-3">Edit the review and check again, or submit anyway. You decide.</p>}
    </div>
  );
}
