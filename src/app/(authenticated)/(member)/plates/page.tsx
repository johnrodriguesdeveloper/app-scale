import { redirect } from "next/navigation"
import { Page } from "@/components/page"
import { PlateSearch } from "@/features/vehicles/PlateSearch"
import { getAuthenticatedClient } from "@/lib/supabase/server"

export default async function PlatesPage() {
  const { supabase } = await getAuthenticatedClient()
  const { data: allowed } = await supabase.rpc("can_search_plates")
  if (!allowed) redirect("/")

  return (
    <Page title="Buscar placa" back="/">
      <PlateSearch />
    </Page>
  )
}
