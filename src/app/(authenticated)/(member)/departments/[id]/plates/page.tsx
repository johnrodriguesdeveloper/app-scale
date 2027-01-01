import { redirect } from "next/navigation"
import { PlateSearch } from "@/features/vehicles/PlateSearch"
import { getAuthenticatedClient } from "@/lib/supabase/server"

export default async function DepartmentPlatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getAuthenticatedClient()
  const { data: allowed } = await supabase.rpc("can_search_plates")
  if (!allowed) redirect(`/departments/${(await params).id}/roster`)

  return <PlateSearch />
}
