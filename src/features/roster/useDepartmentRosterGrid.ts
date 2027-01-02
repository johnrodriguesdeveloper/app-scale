"use client"

import { useEffect, useState } from "react"
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  startOfMonth,
  subMonths,
} from "date-fns"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { getSundayEveningServices } from "@/features/availability/eveningServices"
import { isLeaderOfDepartmentChain } from "@/features/departments/departmentLeadership"
import { sortFunctions } from "@/features/departments/functionOrder"
import { invalidateAssignments } from "@/features/departments/invalidate"
import { forMembers } from "@/lib/for-members"
import { preloadWhenIdle } from "@/lib/preload"
import type { DepartmentFunction } from "@/types/department"
import type { ServiceDay } from "@/types/schedule"
import type {
  AvailabilityExceptionEntry,
  BusyUserEntry,
  GridColumn,
  RegularAvailabilityEntry,
  RosterGridEntry,
  RosterGridMember,
} from "@/types/department-roster"

interface RosterStructure {
  allServiceDays: ServiceDay[]
  functions: DepartmentFunction[]
  members: RosterGridMember[]
  /** Services that are always scheduled together in this department. */
  eveningServices: { id: string; hour: string }[]
  /** The signed-in user, to point out their own spot. */
  userId: string | undefined
}

interface RosterMonthData {
  gridColumns: GridColumn[]
  rosterEntries: RosterGridEntry[]
  availabilityExceptions: AvailabilityExceptionEntry[]
  regularAvailabilities: RegularAvailabilityEntry[]
  busyUsers: BusyUserEntry[]
}

async function fetchRosterStructure(
  supabase: ReturnType<typeof createClient>,
  departmentId: string
): Promise<RosterStructure> {
  const [servicesRes, funcsRes, membersRes, { data: department }, user] = await Promise.all([
    supabase.from("service_days").select("*").order("day_of_week"),
    supabase.from("department_functions").select("*").eq("department_id", departmentId),
    supabase
      .from("department_members")
      .select("id, user_id, member_functions(function_id), profiles:user_id(full_name, avatar_url)")
      .eq("department_id", departmentId),
    // Throws so a failed request never lets a leader schedule half of a double shift.
    supabase.from("departments").select("is_double_shift_sunday").eq("id", departmentId).single().throwOnError(),
    getSessionUser(supabase),
  ])

  const allServiceDays = servicesRes.data || []

  return {
    allServiceDays,
    eveningServices: department.is_double_shift_sunday ? getSundayEveningServices(allServiceDays) : [],
    userId: user?.id,
    functions: sortFunctions(funcsRes.data),
    members: (membersRes.data as unknown as RosterGridMember[]) || [],
  }
}

async function fetchRosterCanEdit(
  supabase: ReturnType<typeof createClient>,
  departmentId: string
): Promise<boolean> {
  const user = await getSessionUser(supabase)
  if (!user) return false

  const [{ data: profile }, leads] = await Promise.all([
    supabase.from("profiles").select("org_role").eq("user_id", user.id).single(),
    isLeaderOfDepartmentChain(supabase, user.id, departmentId),
  ])

  return leads || profile?.org_role === "admin" || profile?.org_role === "master"
}

async function fetchRosterMonthData(
  supabase: ReturnType<typeof createClient>,
  departmentId: string,
  currentMonth: Date,
  { allServiceDays, members, eveningServices }: RosterStructure
): Promise<RosterMonthData> {
  const start = startOfMonth(currentMonth)
  const end = endOfMonth(currentMonth)
  const startStr = format(start, "yyyy-MM-dd")
  const endStr = format(end, "yyyy-MM-dd")

  const days = eachDayOfInterval({ start, end })
  const gridColumns: GridColumn[] = []
  days.forEach((day) => {
    const dayOfWeek = getDay(day)
    const servicesForDay = allServiceDays.filter((sd) => sd.day_of_week === dayOfWeek)
    servicesForDay.forEach((service) => {
      const evening = eveningServices.findIndex((s) => s.id === service.id)
      // A double shift is one column, which stands for every evening service.
      if (evening > 0) return
      gridColumns.push({
        date: day,
        dateStr: format(day, "yyyy-MM-dd"),
        service: evening === 0 ? { ...service, name: "à noite" } : service,
      })
    })
  })

  const userIds = members.map((member) => member.user_id)
  const [rostersRes, availabilityExceptions, regularAvailabilities, conflicts] = await Promise.all([
    supabase
      .from("rosters")
      .select(
        "id, function_id, member_id, service_day_id, schedule_date, department_members:member_id(user_id, profiles:user_id(full_name))"
      )
      .eq("department_id", departmentId)
      .gte("schedule_date", startStr)
      .lte("schedule_date", endStr),
    forMembers(userIds, (batch) =>
      supabase
        .from("availability_exceptions")
        .select("user_id, service_day_id, specific_date, is_available")
        .in("user_id", batch)
        .gte("specific_date", startStr)
        .lte("specific_date", endStr)
    ),
    forMembers(userIds, (batch) =>
      supabase.from("availability_routine").select("user_id, service_day_id, is_available").in("user_id", batch)
    ),
    // A member may be scheduled in another department at the same service.
    forMembers(userIds, (batch) =>
      supabase
        .from("rosters")
        .select("schedule_date, service_day_id, function_id, department_members!inner(user_id)")
        .in("department_members.user_id", batch)
        .gte("schedule_date", startStr)
        .lte("schedule_date", endStr)
    ),
  ])

  const rosterEntries: RosterGridEntry[] = (rostersRes.data || []).map((r) => ({
    id: r.id,
    function_id: r.function_id,
    member_id: r.member_id,
    service_day_id: r.service_day_id,
    schedule_date: r.schedule_date,
    user_id: r.department_members?.user_id,
    member_name: r.department_members?.profiles?.full_name || "Escalado",
  }))

  const busyUsers: BusyUserEntry[] = conflicts.map((c) => ({
    user_id: c.department_members?.user_id,
    function_id: c.function_id,
    service_day_id: c.service_day_id,
    schedule_date: c.schedule_date,
  }))

  return {
    gridColumns,
    rosterEntries,
    availabilityExceptions,
    regularAvailabilities,
    busyUsers,
  }
}

function rosterStructureQuery(departmentId: string) {
  return queryOptions({
    queryKey: ["roster-structure", departmentId],
    queryFn: () => fetchRosterStructure(createClient(), departmentId),
  })
}

function rosterCanEditQuery(departmentId: string) {
  return queryOptions({
    queryKey: ["roster-can-edit", departmentId],
    queryFn: () => fetchRosterCanEdit(createClient(), departmentId),
  })
}

function rosterMonthQuery(departmentId: string, month: Date, structure: RosterStructure) {
  return queryOptions({
    queryKey: ["roster-month", departmentId, format(month, "yyyy-MM")],
    queryFn: () => fetchRosterMonthData(createClient(), departmentId, month, structure),
  })
}

export async function prefetchRoster(client: QueryClient, departmentId: string) {
  const [structure] = await Promise.all([
    client.fetchQuery(rosterStructureQuery(departmentId)),
    client.prefetchQuery(rosterCanEditQuery(departmentId)),
  ])
  await client.prefetchQuery(rosterMonthQuery(departmentId, startOfMonth(new Date()), structure))
}

export function useDepartmentRosterGrid(departmentId: string | undefined) {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const [currentMonth, setCurrentMonth] = useState(startOfMonth(new Date()))

  const [showMemberSelect, setShowMemberSelect] = useState(false)
  const [selectedCell, setSelectedCell] = useState<{
    functionId: string
    functionName: string
    serviceId: string
    date: Date
  } | null>(null)

  const { data: structure } = useQuery({
    ...rosterStructureQuery(departmentId!),
    enabled: !!departmentId,
  })

  const { data: canEdit = false } = useQuery({
    ...rosterCanEditQuery(departmentId!),
    enabled: !!departmentId,
  })

  const { data: monthData, isPending: loading } = useQuery({
    ...rosterMonthQuery(departmentId!, currentMonth, structure!),
    enabled: !!departmentId && !!structure,
  })

  useEffect(() => {
    if (!departmentId || !structure || !monthData) return
    return preloadWhenIdle(() =>
      queryClient.prefetchQuery(rosterMonthQuery(departmentId, addMonths(currentMonth, 1), structure))
    )
  }, [currentMonth, departmentId, monthData, queryClient, structure])

  const functions = structure?.functions ?? []
  const members = structure?.members ?? []
  const gridColumns = monthData?.gridColumns ?? []
  const rosterEntries = monthData?.rosterEntries ?? []
  const availabilityExceptions = monthData?.availabilityExceptions ?? []
  const regularAvailabilities = monthData?.regularAvailabilities ?? []
  const busyUsers = monthData?.busyUsers ?? []

  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1))
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1))

  const eveningServices = structure?.eveningServices ?? []
  const isDoubleShift = (serviceId: string) => eveningServices.some((s) => s.id === serviceId)
  // Every service a column stands for: both evening services in a double shift.
  const getServiceIds = (serviceId: string) =>
    isDoubleShift(serviceId) ? eveningServices.map((s) => s.id) : [serviceId]

  const getDoubleShiftHours = (serviceId: string) =>
    isDoubleShift(serviceId) ? eveningServices.map((s) => s.hour) : []

  const getCellEntries = (functionId: string, dateStr: string, serviceId: string) =>
    getServiceIds(serviceId).flatMap(
      (id) =>
        rosterEntries.find(
          (e) => e.function_id === functionId && e.schedule_date === dateStr && e.service_day_id === id
        ) ?? []
    )

  const getCell = (functionId: string, dateStr: string, serviceId: string) => {
    const entries = getCellEntries(functionId, dateStr, serviceId)
    const isComplete = entries.length === getServiceIds(serviceId).length
    const sameMember = entries.every((e) => e.member_id === entries[0].member_id)
    return {
      isComplete,
      memberIds: entries.flatMap((e) => e.member_id ?? []),
      isMe: entries.some((e) => e.user_id && e.user_id === structure?.userId),
      name:
        sameMember && isComplete
          ? entries[0].member_name
          : // Older schedules may have different people, or only one of the evening services filled.
            entries
              .map((e) => `${e.member_name} (${eveningServices.find((s) => s.id === e.service_day_id)?.hour})`)
              .join(" / "),
    }
  }

  /** The date of each service the member has this month in this department. Each evening service counts, as in the report. */
  const getScheduledDates = (memberId: string) =>
    rosterEntries.filter((e) => e.member_id === memberId).map((e) => e.schedule_date).sort()

  const selectedServiceIds = selectedCell ? getServiceIds(selectedCell.serviceId) : []
  const selectedEntries = selectedCell
    ? getCellEntries(selectedCell.functionId, format(selectedCell.date, "yyyy-MM-dd"), selectedCell.serviceId)
    : []

  const getFilteredMembers = () => {
    if (!selectedCell) return []
    const dateStr = format(selectedCell.date, "yyyy-MM-dd")

    return members.filter((member) => {
      const hasFunction = member.member_functions?.some(
        (mf) => mf.function_id === selectedCell.functionId
      )

      const isUnavailable = selectedServiceIds.some((serviceId) => {
        const exception = availabilityExceptions.find(
          (e) =>
            e.user_id === member.user_id &&
            e.specific_date?.startsWith(dateStr) &&
            (!e.service_day_id || e.service_day_id === serviceId)
        )

        if (exception) return !exception.is_available

        const regular = regularAvailabilities.find(
          (a) => a.user_id === member.user_id && a.service_day_id === serviceId
        )

        if (regular) return !regular.is_available

        return false
      })

      const alreadyInCell = selectedEntries.filter((e) => e.member_id === member.id)
      // Someone scheduled for this function at one evening service can still be completed with the other.
      const isBusy =
        alreadyInCell.length === selectedServiceIds.length ||
        busyUsers.some(
          (b) =>
            b.user_id === member.user_id &&
            b.schedule_date?.startsWith(dateStr) &&
            selectedServiceIds.includes(b.service_day_id ?? "") &&
            b.function_id !== selectedCell.functionId
        )

      return hasFunction && !isUnavailable && !isBusy
    })
  }

  const openCell = (cell: NonNullable<typeof selectedCell>) => {
    setSelectedCell(cell)
    setShowMemberSelect(true)
    // Another leader may have scheduled someone since the month was loaded.
    void queryClient.invalidateQueries({ queryKey: ["roster-month", departmentId] })
  }

  const invalidateMonth = () => invalidateAssignments(queryClient)

  const addMemberMutation = useMutation({
    mutationFn: async (memberDbId: string) => {
      if (!selectedCell || !departmentId || !canEdit) return

      const replacedIds = selectedEntries.map((e) => e.id)

      // Insert first: a failed insert must not leave the cell empty.
      const { error } = await supabase.from("rosters").insert(
        selectedServiceIds.map((serviceId) => ({
          department_id: departmentId,
          function_id: selectedCell.functionId,
          member_id: memberDbId,
          service_day_id: serviceId,
          schedule_date: format(selectedCell.date, "yyyy-MM-dd"),
        }))
      )
      if (error) throw error

      if (replacedIds.length > 0) {
        const { error: deleteError } = await supabase.from("rosters").delete().in("id", replacedIds)
        if (deleteError) throw deleteError
      }

      // The schedule is saved either way; the member also gets a reminder the day before.
      void fetch("/api/push/scheduled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: memberDbId }),
        keepalive: true,
      }).catch(() => {})
    },
    onSuccess: () => {
      setShowMemberSelect(false)
      invalidateMonth()
    },
    onError: (err) => {
      // Supabase errors are plain objects. The database says who is already scheduled and where.
      window.alert(err?.message || "Erro ao escalar membro.")
      invalidateMonth()
    },
  })

  const removeDirectlyMutation = useMutation({
    mutationFn: async () => {
      if (!canEdit) return
      const ids = selectedEntries.map((e) => e.id)
      const { error } = await supabase.from("rosters").delete().in("id", ids)
      if (error) throw error
    },
    onSuccess: () => {
      setShowMemberSelect(false)
      invalidateMonth()
    },
    onError: (err) => {
      window.alert(err instanceof Error ? err.message : "Erro ao remover da escala.")
    },
  })

  return {
    currentMonth,
    loading,
    gridColumns,
    functions,
    canEdit,
    showMemberSelect,
    setShowMemberSelect,
    selectedCell,
    openCell,
    isSelectedCellFilled: selectedEntries.length > 0,
    doubleShiftHours: selectedCell ? getDoubleShiftHours(selectedCell.serviceId) : [],
    getDoubleShiftHours,
    saving: addMemberMutation.isPending || removeDirectlyMutation.isPending,
    prevMonth,
    nextMonth,
    getCell,
    getScheduledDates,
    getFilteredMembers,
    handleAddMember: (memberDbId: string) => addMemberMutation.mutate(memberDbId),
    handleRemoveDirectly: () => removeDirectlyMutation.mutate(),
  }
}
