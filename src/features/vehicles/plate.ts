import { createClient, getSessionUser } from "@/lib/supabase/client"

export const cleanPlate = (text: string) => text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 7)

// Accepts the old format (ABC1234) and the Mercosul one (ABC1D23).
export function checkPlate(plate: string) {
  if (!/^[A-Z]{3}\d[A-Z\d]\d{2}$/.test(plate)) {
    throw new Error("Placa inválida. Use o formato ABC1234 ou ABC1D23.")
  }
}

// An empty plate means no car.
export async function savePlate(plate: string) {
  if (plate) checkPlate(plate)
  const supabase = createClient()
  const user = await getSessionUser(supabase)
  if (!user) throw new Error("Entre novamente para salvar.")
  const { error } = await supabase
    .from("member_vehicles")
    .upsert({ user_id: user.id, plate: plate || null, updated_at: new Date().toISOString() })
  if (error) throw new Error("Não foi possível salvar. Tente novamente.")
}
