import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// All database access happens on the server with the service-role key.
// Row Level Security is enabled with no public policies, so the browser
// (and anyone holding the anon key) cannot read reviews directly; access
// rules (manager sees all, employee sees only their own) live in our API.

let client: SupabaseClient | null = null;

export function isDbConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function db(): SupabaseClient {
  if (!isDbConfigured()) {
    throw new Error("Supabase is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
  }
  client ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
