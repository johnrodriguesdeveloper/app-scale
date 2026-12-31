import { getAuthenticatedClient } from "@/lib/supabase/server"

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await getAuthenticatedClient()

  return <>{children}</>
}
