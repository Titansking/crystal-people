import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ManagerDashboard } from "@/components/ManagerDashboard";
import { SetupNotice } from "@/components/SetupNotice";
import { listAllReviews } from "@/lib/reviews";
import { monthKey } from "@/lib/review-utils";
import { getSessionUser } from "@/lib/session";
import { isDbConfigured } from "@/lib/supabase";
import { EMPLOYEES } from "@/lib/users";

export default async function ManagerPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "manager") redirect("/employee");
  if (!isDbConfigured()) return <SetupNotice />;

  const reviews = await listAllReviews();

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <ManagerDashboard employees={EMPLOYEES} initialReviews={reviews} currentMonth={monthKey()} />
      </main>
    </>
  );
}
