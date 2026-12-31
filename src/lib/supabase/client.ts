import { createBrowserClient } from "@supabase/ssr"
import type { Database } from "@/types/database"

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Reads the user from the local session instead of asking the auth server.
// Row level security still checks the token on every query.
export async function getSessionUser(supabase: ReturnType<typeof createClient>) {
  const { data } = await supabase.auth.getSession()
  return data.session?.user ?? null
}
