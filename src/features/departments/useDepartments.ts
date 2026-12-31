"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { preloadWhenIdle } from "@/lib/preload"
import { invalidateDepartments } from "./invalidate"
import type { Department } from "@/types/department"

interface DepartmentsData {
  departments: Department[]
  isAdmin: boolean
  isMaster: boolean
  isLeader: Record<string, boolean>
}

async function fetchDepartments(supabase: ReturnType<typeof createClient>): Promise<DepartmentsData> {
  const empty: DepartmentsData = { departments: [], isAdmin: false, isMaster: false, isLeader: {} }

  const user = await getSessionUser(supabase)
  if (!user) return empty

  const [{ data: profile }, { data: leaders }] = await Promise.all([
    supabase.from("profiles").select("organization_id, org_role").eq("user_id", user.id).single(),
    supabase.from("department_leaders").select("department_id").eq("user_id", user.id),
  ])

  if (!profile) return empty

  const masterStatus = profile.org_role === "master"
  const adminStatus = profile.org_role === "admin" || masterStatus

  let deptsData: Department[] = []

  if (adminStatus) {
    const { data } = await supabase
      .from("departments")
      .select("id, name, description")
      .eq("organization_id", profile.organization_id!)
      .is("parent_id", null)
      .order("priority_order", { ascending: false })
    deptsData = data || []
  } else {
    const { data } = await supabase
      .from("departments")
      .select("id, name, description, department_members!inner(user_id)")
      .eq("department_members.user_id", user.id)
      .order("name")
    deptsData = data || []
  }

  const leaderMap: Record<string, boolean> = {}
  leaders?.forEach((leader) => {
    leaderMap[leader.department_id] = true
  })

  return { departments: deptsData, isAdmin: adminStatus, isMaster: masterStatus, isLeader: leaderMap }
}

export const departmentsQuery = queryOptions({
  queryKey: ["departments"],
  queryFn: () => fetchDepartments(createClient()),
})

export function useDepartments() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const router = useRouter()

  const { data, isLoading: loading } = useQuery(departmentsQuery)

  // Preloads the department being pointed at, or the first of the list.
  const [selected, setSelected] = useState<string>()
  const target = data?.departments.find((d) => d.id === selected)?.id ?? data?.departments[0]?.id
  useEffect(() => {
    if (!target) return
    return preloadWhenIdle(async () => {
      router.prefetch(`/departments/${target}`)
      const { departmentDetailsQuery } = await import("./useDepartmentDetails")
      await queryClient.prefetchQuery(departmentDetailsQuery(target))
    })
  }, [queryClient, router, target])

  const deleteMutation = useMutation({
    mutationFn: async (departmentId: string) => {
      const { error } = await supabase.from("departments").delete().eq("id", departmentId)
      if (error) throw new Error("Verifique se há membros ou escalas vinculadas antes de excluir.")
    },
    onSuccess: () => invalidateDepartments(queryClient),
  })

  return {
    departments: data?.departments ?? [],
    loading,
    isAdmin: data?.isAdmin ?? false,
    isMaster: data?.isMaster ?? false,
    isLeader: data?.isLeader ?? {},
    setSelected,
    deleteDepartment: (departmentId: string) => deleteMutation.mutateAsync(departmentId),
  }
}
