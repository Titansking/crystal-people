import { cookies } from "next/headers";
import { z } from "zod";
import { SESSION_COOKIE, encodeSession } from "@/lib/session";
import { findUser } from "@/lib/users";

const body = z.object({ userId: z.string() });

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  const user = parsed.success ? findUser(parsed.data.userId) : undefined;
  if (!user) return Response.json({ error: "Unknown user" }, { status: 400 });

  const store = await cookies();
  store.set(SESSION_COOKIE, encodeSession(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return Response.json({ redirect: user.role === "manager" ? "/manager" : "/employee" });
}

export async function DELETE() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
