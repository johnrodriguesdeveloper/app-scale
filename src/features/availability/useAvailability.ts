"use client"

import { useMemo, useState } from "react"
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import {
  addMonths,
  endOfMonth,
  format,
  getDate,
  getDay,
  isBefore,
  parse,
  startOfMonth,
  subMonths,
} from "date-fns"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { buildMonthAvailability } from "@/features/availability/buildMonthAvailability"
import { fetchRoutineHistory, getRoutineForMonth } from "@/features/availability/routineHistory"
import { getTargetMonthDate } from "@/utils/getTargetMonthDate"
import type {
  AvailabilityException,
  AvailabilityRoutine,
  AvailabilityRoutineHistoryEntry,
  ExpandedCalendarItem,
} from "@/types/availability"
import type { ServiceDay } from "@/types/schedule"

export const fullDayNames = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
]

// service_days has no time column; the hour is only part of the name.
const SUNDAY_EVENING_NAME = /\b(17|19)\s*(h|:)/i

interface RoutineData {
  serviceDays: ServiceDay[]
  availability: AvailabilityRoutine[]
  /** Sunday evening services that always share one answer; empty when the member has no double shift. */
  linkedServiceIds: string[]
}

async function fetchRoutineData(supabase: ReturnType<typeof createClient>): Promise<RoutineData> {
  const user = await getSessionUser(supabase)
  if (!user) return { serviceDays: [], availability: [], linkedServiceIds: [] }

  const [{ data: serviceData }, { data: routineData }, { data: doubleShift }] = await Promise.all([
    supabase.from("service_days").select("*").order("day_of_week", { ascending: true }),
    supabase.from("availability_routine").select("*").eq("user_id", user.id),
    // Throws so a failed request never lets the member answer the two services differently.
    supabase
      .from("departments")
      .select("id, department_members!inner(user_id)")
      .eq("is_double_shift_sunday", true)
      .eq("department_members.user_id", user.id)
      .limit(1)
      .throwOnError(),
  ])

  const serviceDays = serviceData || []
  const linkedServiceIds = doubleShift.length
    ? serviceDays.filter((s) => s.day_of_week === 0 && SUNDAY_EVENING_NAME.test(s.name ?? "")).map((s) => s.id)
    : []

  return { serviceDays, availability: routineData || [], linkedServiceIds }
}

async function fetchMonthExceptions(
  supabase: ReturnType<typeof createClient>,
  currentMonth: Date
): Promise<AvailabilityException[]> {
  const user = await getSessionUser(supabase)
  if (!user) return []

  const start = startOfMonth(currentMonth)
  const end = endOfMonth(currentMonth)

  const { data } = await supabase
    .from("availability_exceptions")
    .select("*")
    .eq("user_id", user.id)
    .gte("specific_date", start.toISOString())
    .lte("specific_date", end.toISOString())

  return (data as AvailabilityException[]) || []
}

async function fetchOwnRoutineHistory(
  supabase: ReturnType<typeof createClient>
): Promise<AvailabilityRoutineHistoryEntry[]> {
  const user = await getSessionUser(supabase)
  if (!user) return []
  return fetchRoutineHistory(supabase, [user.id])
}

const routineQuery = queryOptions({
  queryKey: ["availability-routine"],
  queryFn: () => fetchRoutineData(createClient()),
})

function monthExceptionsQuery(month: Date) {
  return queryOptions({
    queryKey: ["availability-exceptions", format(month, "yyyy-MM")],
    queryFn: () => fetchMonthExceptions(createClient(), month),
  })
}

export async function prefetchAvailability(client: QueryClient) {
  await Promise.all([
    client.prefetchQuery(routineQuery),
    client.prefetchQuery(monthExceptionsQuery(getTargetMonthDate())),
  ])
}

export function useAvailability() {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const minDate = getTargetMonthDate()

  const [currentMonth, setCurrentMonth] = useState(minDate)
  const [saving, setSaving] = useState<{ [key: string]: boolean }>({})

  const routineKey = routineQuery.queryKey
  const historyKey = ["availability-routine-history"]
  const monthKey = monthExceptionsQuery(currentMonth).queryKey

  const isEditableMonth = !isBefore(startOfMonth(currentMonth), startOfMonth(minDate))

  const { data: routineData, isLoading: routineLoading } = useQuery(routineQuery)

  // Locked (past) months must show the routine the member had back then, not
  // today's — only fetched once the member navigates to one.
  const { data: routineHistory, isLoading: historyLoading } = useQuery({
    queryKey: historyKey,
    queryFn: () => fetchOwnRoutineHistory(supabase),
    enabled: !isEditableMonth,
  })

  const loading = routineLoading || (!isEditableMonth && historyLoading)

  const { data: monthExceptions = [] } = useQuery({
    ...monthExceptionsQuery(currentMonth),
    enabled: !!routineData && routineData.serviceDays.length > 0,
  })

  const serviceDays = routineData?.serviceDays ?? []
  const linkedServiceIds = routineData?.linkedServiceIds ?? []
  const withLinked = (serviceDayId: string) =>
    linkedServiceIds.includes(serviceDayId) ? linkedServiceIds : [serviceDayId]
  const savingKeys = (keys: string[], value: boolean) =>
    setSaving((prev) => ({ ...prev, ...Object.fromEntries(keys.map((key) => [key, value])) }))
  const liveAvailability = routineData?.availability
  const availability = useMemo<AvailabilityRoutine[]>(
    () =>
      isEditableMonth
        ? (liveAvailability ?? [])
        : getRoutineForMonth(routineHistory ?? [], currentMonth),
    [isEditableMonth, liveAvailability, routineHistory, currentMonth]
  )

  const expandedCalendar = useMemo<ExpandedCalendarItem[]>(
    () => buildMonthAvailability(currentMonth, serviceDays, availability, monthExceptions),
    [availability, monthExceptions, currentMonth, serviceDays]
  )

  const toggleRoutineMutation = useMutation({
    mutationFn: async ({ serviceDayId, value }: { serviceDayId: string; value: boolean }) => {
      const targetService = serviceDays.find((sd) => sd.id === serviceDayId)
      if (!targetService) return

      const user = await getSessionUser(supabase)
      if (!user) return

      const { error: routineError } = await supabase
        .from("availability_routine")
        .upsert(
          withLinked(serviceDayId).map((id) => ({ user_id: user.id, service_day_id: id, is_available: value })),
          { onConflict: "user_id,service_day_id" }
        )
      if (routineError) throw routineError

      const todayStr = format(new Date(), "yyyy-MM-dd")
      const { data: futureExceptions } = await supabase
        .from("availability_exceptions")
        .select("specific_date")
        .eq("user_id", user.id)
        .gte("specific_date", todayStr)

      const datesToDelete = (futureExceptions || [])
        .filter((e) => getDay(parse(e.specific_date, "yyyy-MM-dd", new Date())) === targetService.day_of_week)
        .map((e) => e.specific_date)

      if (datesToDelete.length > 0) {
        await supabase
          .from("availability_exceptions")
          .delete()
          .eq("user_id", user.id)
          .in("specific_date", datesToDelete)
      }
    },
    onMutate: async ({ serviceDayId, value }) => {
      const ids = withLinked(serviceDayId)
      savingKeys(ids, true)

      const targetService = serviceDays.find((sd) => sd.id === serviceDayId)

      queryClient.setQueryData(routineKey, (old?: RoutineData) => {
        if (!old) return old
        const filtered = old.availability.filter((a) => !ids.includes(a.service_day_id))
        return {
          ...old,
          availability: [
            ...filtered,
            ...ids.map((id) => ({ user_id: "temp", service_day_id: id, is_available: value })),
          ],
        }
      })

      if (targetService) {
        queryClient.setQueryData(monthKey, (old?: AvailabilityException[]) =>
          (old || []).filter(
            (e) => getDay(parse(e.specific_date, "yyyy-MM-dd", new Date())) !== targetService.day_of_week
          )
        )
      }
    },
    onError: () => {
      window.alert("Não foi possível sincronizar a rotina.")
      queryClient.invalidateQueries({ queryKey: routineKey })
    },
    onSettled: (_data, _error, { serviceDayId }) => {
      queryClient.invalidateQueries({ queryKey: routineKey })
      queryClient.invalidateQueries({ queryKey: historyKey })
      queryClient.invalidateQueries({ queryKey: ["availability-exceptions"] })
      savingKeys(withLinked(serviceDayId), false)
    },
  })

  const toggleExceptionMutation = useMutation({
    mutationFn: async ({ item, newValue }: { item: ExpandedCalendarItem; newValue: boolean }) => {
      const user = await getSessionUser(supabase)
      if (!user) return

      const exceptions = withLinked(item.service.id).map((id) => ({
        user_id: user.id,
        specific_date: item.dateStr,
        service_day_id: id,
        is_available: newValue,
      }))

      const { error } = await supabase.from("availability_exceptions").upsert(exceptions, {
        onConflict: "user_id,specific_date,service_day_id",
      })

      if (error) throw error
    },
    onMutate: async ({ item, newValue }) => {
      const ids = withLinked(item.service.id)
      savingKeys(ids.map((id) => `${item.dateStr}-${id}`), true)

      queryClient.setQueryData(monthKey, (old?: AvailabilityException[]) => {
        const filtered = (old || []).filter(
          (e) => !(e.specific_date === item.dateStr && !!e.service_day_id && ids.includes(e.service_day_id))
        )
        return [
          ...filtered,
          ...ids.map((id) => ({
            user_id: "temp",
            specific_date: item.dateStr,
            service_day_id: id,
            is_available: newValue,
          })),
        ]
      })
    },
    onError: () => {
      window.alert("Não foi possível salvar.")
      queryClient.invalidateQueries({ queryKey: monthKey })
    },
    onSettled: (_data, _error, { item }) => {
      savingKeys(withLinked(item.service.id).map((id) => `${item.dateStr}-${id}`), false)
    },
  })

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1))
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1))

  return {
    currentMonth,
    serviceDays,
    availability,
    expandedCalendar,
    loading,
    saving,
    hasDoubleShift: linkedServiceIds.length > 1,
    isEditableMonth,
    dayOfMonth: getDate(new Date()),
    handlePrevMonth,
    handleNextMonth,
    handleToggleException: (item: ExpandedCalendarItem, newValue: boolean) =>
      toggleExceptionMutation.mutate({ item, newValue }),
    handleToggleRoutine: (serviceDayId: string, value: boolean) =>
      toggleRoutineMutation.mutate({ serviceDayId, value }),
  }
}
