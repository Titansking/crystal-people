"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { User } from "@/lib/users";
import { Avatar } from "./Avatar";

export function LoginPicker({ manager, employees }: { manager: User; employees: User[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) => `${e.name} ${e.title} ${e.team}`.toLowerCase().includes(q));
  }, [employees, query]);

  async function signIn(userId: string) {
    setPending(userId);
    setError("");
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not sign in");
      setPending(null);
      return;
    }
    router.push(data.redirect);
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-3">Manager</h2>
        <button
          type="button"
          onClick={() => signIn(manager.id)}
          disabled={pending !== null}
          className="group flex w-full items-center gap-4 rounded-xl border border-ink bg-ink p-4 text-left text-white transition hover:bg-black disabled:opacity-60"
        >
          <Avatar name={manager.name} size={40} />
          <div className="flex-1">
            <div className="font-medium">{manager.name}</div>
            <div className="text-sm text-white/60">
              {manager.title} · reviews a team of {employees.length}
            </div>
          </div>
          <span className="text-sm text-white/70 group-hover:text-white">
            {pending === manager.id ? "Signing in…" : "Continue →"}
          </span>
        </button>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-3">Employees</h2>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, role or team"
            aria-label="Search employees"
            className="w-56 rounded-md border border-line bg-card px-3 py-1.5 text-sm outline-none focus:border-ink-3"
          />
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {filtered.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => signIn(e.id)}
                disabled={pending !== null}
                className="flex w-full items-center gap-3 rounded-lg border border-line bg-card px-3 py-2.5 text-left transition hover:border-ink-3 disabled:opacity-60"
              >
                <Avatar name={e.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{e.name}</div>
                  <div className="truncate text-xs text-ink-3">
                    {e.title} · {e.team}
                  </div>
                </div>
                {pending === e.id && <span className="text-xs text-ink-3">…</span>}
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="text-sm text-ink-3">No one matches “{query}”.</li>}
        </ul>
      </section>
      {error && <p className="text-sm text-bad">{error}</p>}
    </div>
  );
}
