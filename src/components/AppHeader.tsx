import type { User } from "@/lib/users";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { SignOutButton } from "./SignOutButton";

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Brand />
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <div className="text-sm font-medium">{user.name}</div>
            <div className="text-xs text-ink-3">
              {user.role === "manager" ? "Manager" : "Employee"} · {user.title}
            </div>
          </div>
          <Avatar name={user.name} />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
