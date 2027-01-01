import { ArrowLeft } from "lucide-react"
import { redirect } from "next/navigation"
import { MemberLink as Link } from "@/components/nav/member-link"
import { PlateSearch } from "@/features/vehicles/PlateSearch"
import { getAuthenticatedClient } from "@/lib/supabase/server"

export default async function PlatesPage() {
  const { supabase } = await getAuthenticatedClient()
  const { data: allowed } = await supabase.rpc("can_search_plates")
  if (!allowed) redirect("/")

  return (
    <div>
      <div className="flex items-center border-b border-border bg-card px-4 py-6">
        <Link href="/" aria-label="Voltar" className="mr-4 rounded-lg bg-muted p-2">
          <ArrowLeft className="size-6" />
        </Link>
        <h1 className="text-xl font-bold">Buscar placa</h1>
      </div>
      <PlateSearch />
    </div>
  )
}
