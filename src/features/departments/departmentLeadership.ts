import { createClient } from "@/lib/supabase/client"

export async function getDepartmentSubtreeIds(
  supabase: ReturnType<typeof createClient>,
  rootId: string
): Promise<string[]> {
  const ids = [rootId]
  let frontier = [rootId]

  for (let depth = 0; depth < 20 && frontier.length > 0; depth++) {
    const { data } = await supabase.from("departments").select("id").in("parent_id", frontier)
    const children = (data ?? []).map((d) => d.id as string)
    if (children.length === 0) break
    ids.push(...children)
    frontier = children
  }

  return ids
}

export async function isLeaderOfDepartmentChain(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  departmentId: string
): Promise<boolean> {
  const { data } = await supabase
    .rpc("is_department_leader_or_ancestor", { p_department_id: departmentId, p_user_id: userId })
  return !!data
}
