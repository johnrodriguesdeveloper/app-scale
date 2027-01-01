import { NextResponse } from "next/server"
import { sendPush } from "@/lib/push"
import { createClient } from "@/lib/supabase/server"
import { createServiceRoleClient } from "@/lib/supabase/service-role"

export const maxDuration = 30

// Tells the leaders of the department, and of the departments above it, about the caller's own request.
export async function POST() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser()
  if (!user) return new NextResponse("Unauthorized", { status: 401 })

  const supabase = createServiceRoleClient()

  // Marking the request as notified in the same step that reads it keeps repeated calls from notifying twice.
  const { data: request } = await supabase
    .from("department_join_requests")
    .update({ notified_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("notified_at", null)
    .select("department_id, profiles(full_name)")
    .maybeSingle()
    .throwOnError()
  if (!request) return new NextResponse(null, { status: 204 })

  const [{ data: departments }, { data: leaders }] = await Promise.all([
    supabase.from("departments").select("id, name, parent_id").throwOnError(),
    supabase.from("department_leaders").select("department_id, user_id").throwOnError(),
  ])

  const byId = new Map(departments.map((department) => [department.id, department]))
  const chain = new Set<string>()
  let current: string | null | undefined = request.department_id
  while (current && !chain.has(current)) {
    chain.add(current)
    current = byId.get(current)?.parent_id
  }

  const leaderIds = new Set(
    leaders.filter((leader) => chain.has(leader.department_id)).map((leader) => leader.user_id)
  )
  leaderIds.delete(user.id)

  await sendPush(
    supabase,
    Array.from(leaderIds, (userId) => ({
      userId,
      title: "Novo pedido de entrada",
      body: `${request.profiles?.full_name ?? "Uma pessoa"} quer entrar em ${byId.get(request.department_id)?.name}.`,
      url: `/departments/${request.department_id}/members`,
      tag: `join-request-${user.id}`,
    }))
  )

  return new NextResponse(null, { status: 204 })
}
