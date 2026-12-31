"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { preloadWhenIdle } from "@/lib/preload"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { isLeaderOfDepartmentChain } from "@/features/departments/departmentLeadership"
import { createFunction, deleteFunction, updateFunction } from "./functionApi"
import { invalidateDepartments } from "./invalidate"
import type { Department, DepartmentFunction, DepartmentMember } from "@/types/department"

interface DepartmentDetailsData {
  department: Department | null
  parentDepartment: Department | null
  subDepartments: Department[]
  members: DepartmentMember[]
  functions: DepartmentFunction[]
  isAdmin: boolean
  isMaster: boolean
  isLeader: boolean
  departmentLeaders: string[]
}

async function fetchDepartmentDetails(
  supabase: ReturnType<typeof createClient>,
  id: string
): Promise<DepartmentDetailsData> {
  const empty: DepartmentDetailsData = {
    department: null,
    parentDepartment: null,
    subDepartments: [],
    members: [],
    functions: [],
    isAdmin: false,
    isMaster: false,
    isLeader: false,
    departmentLeaders: [],
  }

  const user = await getSessionUser(supabase)
  if (!user) return empty

  const [profileRes, deptRes, membersRes, subDeptsRes, functionsRes, leadersRes, leads] = await Promise.all([
    supabase.from("profiles").select("org_role").eq("user_id", user.id).single(),
    supabase
      .from("departments")
      .select("id, name, description, priority_order, availability_deadline_day, parent_id, organization_id")
      .eq("id", id)
      .single(),
    supabase
      .from("department_members")
      .select(
        "id, user_id, dept_role, profiles:user_id(full_name, avatar_url), member_functions(department_functions(id, name))"
      )
      .eq("department_id", id),
    supabase
      .from("departments")
      .select("id, name, description, parent_id")
      .eq("parent_id", id)
      .order("name"),
    supabase
      .from("department_functions")
      .select("id, name, description")
      .eq("department_id", id)
      .order("name"),
    supabase.from("department_leaders").select("user_id").eq("department_id", id),
    isLeaderOfDepartmentChain(supabase, user.id, id),
  ])

  const masterStatus = profileRes.data?.org_role === "master"
  const isAdmin = profileRes.data?.org_role === "admin" || masterStatus
  const isLeader = isAdmin || leads

  let parentDepartment: Department | null = null
  if (deptRes.data?.parent_id) {
    const { data } = await supabase
      .from("departments")
      .select("id, name")
      .eq("id", deptRes.data.parent_id)
      .single()
    parentDepartment = data
  }

  return {
    department: deptRes.data,
    parentDepartment,
    subDepartments: subDeptsRes.data || [],
    members: (membersRes.data as unknown as DepartmentMember[]) || [],
    functions: functionsRes.data || [],
    isAdmin,
    isMaster: masterStatus,
    isLeader,
    departmentLeaders: leadersRes.data?.map((leader) => leader.user_id) ?? [],
  }
}

export function departmentDetailsQuery(id: string) {
  return queryOptions({
    queryKey: ["department-details", id],
    queryFn: () => fetchDepartmentDetails(createClient(), id),
  })
}

export function useDepartmentDetails(id: string | undefined) {
  const router = useRouter()
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { data, isLoading: loading } = useQuery({ ...departmentDetailsQuery(id!), enabled: !!id })
  const ready = !!data?.department

  useEffect(() => {
    if (!ready || !id) return
    return preloadWhenIdle(
      async () => {
        router.prefetch(`/departments/${id}/members`)
        const { memberListQuery } = await import("./useMemberList")
        await queryClient.prefetchQuery(memberListQuery(id))
      },
      async () => {
        router.prefetch(`/departments/${id}/roster`)
        const { prefetchRoster } = await import("@/features/roster/useDepartmentRosterGrid")
        await prefetchRoster(queryClient, id)
      }
    )
  }, [id, queryClient, ready, router])

  const invalidate = () => invalidateDepartments(queryClient)

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      await supabase.from("rosters").delete().eq("member_id", memberId)
      await supabase.from("department_members").delete().eq("id", memberId)
    },
    onSuccess: invalidate,
  })

  const deleteSubDepartmentMutation = useMutation({
    mutationFn: async (subDeptId: string) => {
      const { error } = await supabase.from("departments").delete().eq("id", subDeptId)
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const deleteFunctionMutation = useMutation({
    mutationFn: deleteFunction,
    onSuccess: invalidate,
  })

  const createFunctionMutation = useMutation({
    mutationFn: (name: string) => createFunction(id!, name),
    onSuccess: invalidate,
  })

  const editFunctionMutation = useMutation({
    mutationFn: ({ functionId, form }: { functionId: string; form: FormData }) => updateFunction(functionId, form),
    onSuccess: invalidate,
  })

  const createSubDepartmentMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!name.trim() || !id || !data?.department) throw new Error("Nome inválido")
      const { error } = await supabase.from("departments").insert({
        name: name.trim(),
        parent_id: id,
        organization_id: data.department.organization_id!,
        availability_deadline_day: data.department.availability_deadline_day || 20,
        priority_order: 99,
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })

  const handleBack = () => {
    if (data?.department?.parent_id) {
      router.push(`/departments/${data.department.parent_id}`)
    } else {
      router.push("/departments")
    }
  }

  return {
    department: data?.department ?? null,
    parentDepartment: data?.parentDepartment ?? null,
    subDepartments: data?.subDepartments ?? [],
    members: data?.members ?? [],
    functions: data?.functions ?? [],
    isAdmin: data?.isAdmin ?? false,
    isMaster: data?.isMaster ?? false,
    isLeader: data?.isLeader ?? false,
    departmentLeaders: data?.departmentLeaders ?? [],
    loading,
    handleBack,
    removeMember: (memberId: string) => removeMemberMutation.mutateAsync(memberId),
    deleteSubDepartment: (subDeptId: string) => deleteSubDepartmentMutation.mutateAsync(subDeptId),
    deleteFunction: (funcId: string) => deleteFunctionMutation.mutateAsync(funcId),
    createFunction: (name: string) => createFunctionMutation.mutateAsync(name),
    editFunction: (functionId: string, form: FormData) => editFunctionMutation.mutateAsync({ functionId, form }),
    createSubDepartment: (name: string) => createSubDepartmentMutation.mutateAsync(name),
  }
}
