import { redirect } from "next/navigation"
import { getAuthenticatedClient } from "@/lib/supabase/server"
import { AppShell } from "@/components/nav/app-shell"
import { SessionCache } from "@/components/nav/session-cache"

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { supabase, user } = await getAuthenticatedClient()
  const { data } = await supabase
    .from("department_members")
    .select("id")
    .eq("user_id", user.id)
    .limit(1)

  if (!data?.length) {
    redirect("/onboarding")
  }

  return (
    <>
      <SessionCache userId={user.id} />
      <AppShell>{children}</AppShell>
    </>
  )
}
