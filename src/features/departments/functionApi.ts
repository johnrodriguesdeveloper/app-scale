import { createClient } from "@/lib/supabase/client"

// The database lets only leaders of the department (or of one above it) and admins write functions.
// A refused update or delete returns no row instead of an error.
export async function createFunction(departmentId: string, name: string) {
  if (!name.trim()) throw new Error("Informe o nome da função.")
  const { error } = await createClient()
    .from("department_functions")
    .insert({ department_id: departmentId, name: name.trim() })
  if (error?.code === "23505") throw new Error("Já existe uma função com esse nome.")
  if (error) throw new Error("Não foi possível criar a função.")
}

export async function updateFunction(functionId: string, form: FormData) {
  const name = String(form.get("name")).trim()
  if (!name) throw new Error("Informe o nome da função.")
  const { data, error } = await createClient()
    .from("department_functions")
    .update({ name, description: String(form.get("description")).trim() || null })
    .eq("id", functionId)
    .select("id")
  if (error?.code === "23505") throw new Error("Já existe uma função com esse nome.")
  if (!data?.length) throw new Error("Não foi possível salvar. Confira sua permissão e tente novamente.")
}

export async function deleteFunction(functionId: string) {
  const { data, error } = await createClient()
    .from("department_functions")
    .delete()
    .eq("id", functionId)
    .select("id")
  if (error?.code === "23503") throw new Error("Esta função já foi usada em escalas e não pode ser excluída.")
  if (!data?.length) throw new Error("Não foi possível excluir a função.")
}
