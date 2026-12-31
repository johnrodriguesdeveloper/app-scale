import { createClient } from "@/lib/supabase/client"

// The database leaves out every field the signed-in user may not see.
export async function fetchContacts(userIds: string[]) {
  if (!userIds.length) return new Map<string, never>()
  const { data } = await createClient().rpc("profile_contacts", { p_user_ids: userIds }).throwOnError()
  return new Map(data.map((contact) => [contact.id, contact]))
}
