import { Brand } from "./Brand";

export function SetupNotice() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Brand size="lg" />
      <div className="rounded-xl border border-line bg-card p-6">
        <h1 className="text-lg font-semibold">Database not connected yet</h1>
        <p className="mt-2 text-sm text-ink-2">
          Set <code className="font-mono">SUPABASE_URL</code> and{" "}
          <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in <code className="font-mono">.env.local</code>, run{" "}
          <code className="font-mono">supabase/schema.sql</code> in the Supabase SQL editor, then restart the app.
        </p>
      </div>
    </main>
  );
}
