"use client"

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { isLeaderOfDepartmentChain } from "@/features/departments/departmentLeadership"
import { createFunction, deleteFunction, updateFunction } from "./functionApi"
import { sortFunctions } from "./functionOrder"
import { invalidateDepartments } from "./invalidate"
import type { Department, DepartmentFunction } from "@/types/department"

interface DepartmentDetailsData {
  department: Department | null
  subDepartments: Department[]
  memberCount: number
  functions: DepartmentFunction[]
  isAdmin: boolean
  isMaster: boolean
  isLeader: boolean
}

async function fetchDepartmentDetails(
  supabase: ReturnType<typeof createClient>,
  id: string
): Promise<DepartmentDetailsData> {
  const empty: DepartmentDetailsData = {
    department: null,
    subDepartments: [],
    memberCount: 0,
    functions: [],
    isAdmin: false,
    isMaster: false,
    isLeader: false,
  }

  const user = await getSessionUser(supabase)
  if (!user) return empty

  const [profileRes, deptRes, membersRes, subDeptsRes, functionsRes, leads] = await Promise.all([
    supabase.from("profiles").select("org_role").eq("user_id", user.id).single(),
    supabase
      .from("departments")
      .select("id, name, description, priority_order, availability_deadline_day, parent_id, organization_id")
      .eq("id", id)
      .single(),
    supabase.from("department_members").select("id", { count: "exact", head: true }).eq("department_id", id),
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
    isLeaderOfDepartmentChain(supabase, user.id, id),
  ])

  const masterStatus = profileRes.data?.org_role === "master"
  const isAdmin = profileRes.data?.org_role === "admin" || masterStatus
  const isLeader = isAdmin || leads

  return {
    department: deptRes.data,
    subDepartments: subDeptsRes.data || [],
    memberCount: membersRes.count ?? 0,
    functions: sortFunctions(functionsRes.data),
    isAdmin,
    isMaster: masterStatus,
    isLeader,
  }
}

export function departmentDetailsQuery(id: string) {
  return queryOptions({
    queryKey: ["department-details", id],
    queryFn: () => fetchDepartmentDetails(createClient(), id),
  })
}

export function useDepartmentDetails(id: string | undefined) {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { data, isLoading: loading } = useQuery({ ...departmentDetailsQuery(id!), enabled: !!id })
  const invalidate = () => invalidateDepartments(queryClient)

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

  return {
    department: data?.department ?? null,
    subDepartments: data?.subDepartments ?? [],
    memberCount: data?.memberCount ?? 0,
    functions: data?.functions ?? [],
    isAdmin: data?.isAdmin ?? false,
    isMaster: data?.isMaster ?? false,
    isLeader: data?.isLeader ?? false,
    loading,
    deleteSubDepartment: (subDeptId: string) => deleteSubDepartmentMutation.mutateAsync(subDeptId),
    deleteFunction: (funcId: string) => deleteFunctionMutation.mutateAsync(funcId),
    createFunction: (name: string) => createFunctionMutation.mutateAsync(name),
    editFunction: (functionId: string, form: FormData) => editFunctionMutation.mutateAsync({ functionId, form }),
    createSubDepartment: (name: string) => createSubDepartmentMutation.mutateAsync(name),
  }
}
