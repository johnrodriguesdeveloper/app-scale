import { createClient, getSessionUser } from "@/lib/supabase/client"

export const MAX_PLATES = 5

export const cleanPlate = (text: string) => text.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 7)

// Accepts the old format (ABC1234) and the Mercosul one (ABC1D23).
export function checkPlate(plate: string) {
  if (!/^[A-Z]{3}\d[A-Z\d]\d{2}$/.test(plate)) {
    throw new Error("Placa inválida. Use o formato ABC1234 ou ABC1D23.")
  }
}

// Replaces the plates of the signed-in person. An empty list means no car.
export async function savePlates(plates: string[]) {
  const [first = null, ...extra] = new Set(plates.filter(Boolean))
  if (first) [first, ...extra].forEach(checkPlate)
  const supabase = createClient()
  const user = await getSessionUser(supabase)
  if (!user) throw new Error("Entre novamente para salvar.")
  const { error } = await supabase
    .from("member_vehicles")
    .upsert({ user_id: user.id, plate: first, extra_plates: extra, updated_at: new Date().toISOString() })
  if (error) throw new Error("Não foi possível salvar. Tente novamente.")
}
