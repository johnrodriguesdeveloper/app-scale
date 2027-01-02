"use client"

import { queryOptions, useQuery } from "@tanstack/react-query"
import { format, startOfMonth } from "date-fns"
import { fetchContacts } from "@/lib/contacts"
import { shortServiceName } from "@/lib/service-name"
import { compareFunctionNames } from "@/features/departments/functionOrder"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { groupScales, SCALE_COLUMNS } from "./groupScales"
import type { ScaleGroup, TeamMember } from "@/types/my-scales"

async function fetchMyScales(supabase: ReturnType<typeof createClient>): Promise<ScaleGroup[]> {
  const user = await getSessionUser(supabase)
  if (!user) return []

  const { data } = await supabase
    .from("rosters")
    .select(SCALE_COLUMNS)
    .eq("department_members.user_id", user.id)
    // The whole current month, so the calendar also shows the days already served.
    .gte("schedule_date", format(startOfMonth(new Date()), "yyyy-MM-dd"))
    .order("schedule_date", { ascending: true })

  return groupScales(data ?? [])
}

async function fetchScaleTeam(
  supabase: ReturnType<typeof createClient>,
  scale: ScaleGroup
): Promise<TeamMember[]> {
  const { data } = await supabase
    .from("rosters")
    .select("id, department_functions(name), service_days(name), department_members(user_id, profiles(full_name))")
    .eq("department_id", scale.department_id)
    .eq("schedule_date", scale.schedule_date)
    .in("service_day_id", scale.serviceDayIds)

  if (!data) return []

  const contacts = await fetchContacts([...new Set(data.flatMap((item) => item.department_members?.user_id ?? []))])
  const team = new Map<string, TeamMember & { hours: string[] }>()
  for (const item of data) {
    const userId = item.department_members?.user_id ?? ""
    const role = item.department_functions?.name || "Sem função"
    const hour = shortServiceName(item.service_days?.name)
    const key = `${userId} ${role}`
    const same = team.get(key)
    if (same) same.hours.push(hour)
    else
      team.set(key, {
        id: item.id,
        function_name: role,
        member_name: item.department_members?.profiles?.full_name || "Usuário",
        member_phone: contacts.get(userId)?.phone || null,
        is_me: userId === scale.department_members.user_id,
        hours: [hour],
      })
  }

  return [...team.values()]
    .map(({ hours, ...member }) =>
      // Older double shifts may have different people at each service.
      hours.length < scale.serviceDayIds.length
        ? { ...member, function_name: `${member.function_name} (${hours.join(" e ")})` }
        : member
    )
    .sort((a, b) => compareFunctionNames(a.function_name, b.function_name))
}

export const myScalesQuery = queryOptions({
  queryKey: ["my-scales"],
  queryFn: () => fetchMyScales(createClient()),
})

export function useScaleTeam(scale: ScaleGroup | null) {
  return useQuery({
    queryKey: ["scale-team", scale?.department_id, scale?.schedule_date, scale?.serviceDayIds.join()],
    queryFn: () => fetchScaleTeam(createClient(), scale!),
    enabled: !!scale,
  })
}
