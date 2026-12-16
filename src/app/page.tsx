import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { LoginPicker } from "@/components/LoginPicker";
import { getSessionUser } from "@/lib/session";
import { EMPLOYEES, MANAGER } from "@/lib/users";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "manager" ? "/manager" : "/employee");

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12 sm:py-16">
      <Brand size="lg" />
      <h1 className="mt-10 text-3xl font-semibold tracking-tight sm:text-4xl">Who&apos;s checking in?</h1>
      <p className="mt-2 max-w-lg text-ink-2">
        Managers score the team every month; employees see their history and what to focus on next.
      </p>
      <p className="mt-1 text-xs text-ink-3">Prototype sign-in: pick a user, no password required.</p>
      <div className="mt-10">
        <LoginPicker manager={MANAGER} employees={EMPLOYEES} />
      </div>
    </main>
  );
}
