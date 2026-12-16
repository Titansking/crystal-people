import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { findUser, type Role, type User } from "./users";

// Prototype login: the user picks who they are, and we store a signed cookie.
// Signing (HMAC) stops someone from editing the cookie to become another user;
// every API route re-checks the role server-side.

export const SESSION_COOKIE = "cp_session";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not set");
  }
  return "dev-only-secret";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function encodeSession(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

function decodeSession(raw: string | undefined): string | null {
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(sign(id));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return id;
}

export async function getSessionUser(): Promise<User | null> {
  const store = await cookies();
  return findUser(decodeSession(store.get(SESSION_COOKIE)?.value)) ?? null;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "Not signed in");
  if (!roles.includes(user.role)) throw new HttpError(403, "Not allowed");
  return user;
}

/** Turn thrown errors into JSON responses for route handlers. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  const message = err instanceof Error ? err.message : "Unexpected error";
  return Response.json({ error: message }, { status: 500 });
}
