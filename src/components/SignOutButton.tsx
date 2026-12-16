"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/session", { method: "DELETE" });
        router.replace("/");
        router.refresh();
      }}
      className="rounded-md border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink disabled:opacity-50"
    >
      Sign out
    </button>
  );
}
