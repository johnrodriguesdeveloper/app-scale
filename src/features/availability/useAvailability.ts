"use client"

import { useEffect, useMemo, useState } from "react"
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import {
  addMonths,
  endOfMonth,
  format,
  getDay,
  isBefore,
  parse,
  startOfMonth,
  subMonths,
} from "date-fns"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { buildMonthAvailability } from "@/features/availability/buildMonthAvailability"
import { getSundayEveningServices } from "@/features/availability/eveningServices"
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

interface ServiceAnswer {
  serviceDayId: string
  value: boolean
}

interface RoutineData {
  serviceDays: ServiceDay[]
  availability: AvailabilityRoutine[]
  /** Sunday evening services the member serves together; empty when they have no double shift. */
  eveningServices: { id: string; hour: string }[]
  /** Also in a department without double shift, which can use them at only one of those services. */
  servesElsewhere: boolean
}

async function fetchRoutineData(supabase: ReturnType<typeof createClient>): Promise<RoutineData> {
  const user = await getSessionUser(supabase)
  if (!user) return { serviceDays: [], availability: [], eveningServices: [], servesElsewhere: false }

  const [{ data: serviceData }, { data: routineData }, { data: departments }] = await Promise.all([
    supabase.from("service_days").select("*").order("day_of_week", { ascending: true }),
    supabase.from("availability_routine").select("*").eq("user_id", user.id),
    // Throws so a failed request never hides the double-shift rule from the member.
    supabase
      .from("departments")
      .select("is_double_shift_sunday, department_members!inner(user_id)")
      .eq("department_members.user_id", user.id)
      .throwOnError(),
  ])

  const serviceDays = serviceData || []
  return {
    serviceDays,
    availability: routineData || [],
    eveningServices: departments.some((d) => d.is_double_shift_sunday) ? getSundayEveningServices(serviceDays) : [],
    servesElsewhere: departments.some((d) => !d.is_double_shift_sunday),
  }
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
  // today's. Fetched right after the routine so swiping to one does not wait.
  const { data: routineHistory, isLoading: historyLoading } = useQuery({
    queryKey: historyKey,
    queryFn: () => fetchOwnRoutineHistory(supabase),
    enabled: !!routineData,
  })

  const loading = routineLoading || (!isEditableMonth && historyLoading)

  const { data: monthExceptions = [] } = useQuery({
    ...monthExceptionsQuery(currentMonth),
    enabled: !!routineData && routineData.serviceDays.length > 0,
  })

  // The months on each side are one swipe away.
  useEffect(() => {
    for (const month of [subMonths(currentMonth, 1), addMonths(currentMonth, 1)]) {
      queryClient.prefetchQuery(monthExceptionsQuery(month))
    }
  }, [currentMonth, queryClient])

  const serviceDays = routineData?.serviceDays ?? []
  const eveningServices = routineData?.eveningServices ?? []
  // One switch answers both evening services, unless the member picks them through the evening choice.
  const withLinked = (serviceDayId: string, value: boolean): ServiceAnswer[] =>
    eveningServices.some((s) => s.id === serviceDayId)
      ? eveningServices.map((s) => ({ serviceDayId: s.id, value }))
      : [{ serviceDayId, value }]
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
    // All answers belong to the same weekday.
    mutationFn: async (answers: ServiceAnswer[]) => {
      const targetService = serviceDays.find((sd) => sd.id === answers[0].serviceDayId)
      if (!targetService) return

      const user = await getSessionUser(supabase)
      if (!user) return

      const { error: routineError } = await supabase
        .from("availability_routine")
        .upsert(
          answers.map((a) => ({ user_id: user.id, service_day_id: a.serviceDayId, is_available: a.value })),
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
    onMutate: async (answers) => {
      const ids = answers.map((a) => a.serviceDayId)
      savingKeys(ids, true)

      const targetService = serviceDays.find((sd) => sd.id === ids[0])

      queryClient.setQueryData(routineKey, (old?: RoutineData) => {
        if (!old) return old
        const filtered = old.availability.filter((a) => !ids.includes(a.service_day_id))
        return {
          ...old,
          availability: [
            ...filtered,
            ...answers.map((a) => ({ user_id: "temp", service_day_id: a.serviceDayId, is_available: a.value })),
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
    onSettled: (_data, _error, answers) => {
      queryClient.invalidateQueries({ queryKey: routineKey })
      queryClient.invalidateQueries({ queryKey: historyKey })
      queryClient.invalidateQueries({ queryKey: ["availability-exceptions"] })
      savingKeys(answers.map((a) => a.serviceDayId), false)
    },
  })

  const toggleExceptionMutation = useMutation({
    mutationFn: async ({ dateStr, answers }: { dateStr: string; answers: ServiceAnswer[] }) => {
      const user = await getSessionUser(supabase)
      if (!user) return

      const exceptions = answers.map((a) => ({
        user_id: user.id,
        specific_date: dateStr,
        service_day_id: a.serviceDayId,
        is_available: a.value,
      }))

      const { error } = await supabase.from("availability_exceptions").upsert(exceptions, {
        onConflict: "user_id,specific_date,service_day_id",
      })

      if (error) throw error
    },
    onMutate: async ({ dateStr, answers }) => {
      const ids = answers.map((a) => a.serviceDayId)
      savingKeys(ids.map((id) => `${dateStr}-${id}`), true)

      queryClient.setQueryData(monthKey, (old?: AvailabilityException[]) => {
        const filtered = (old || []).filter(
          (e) => !(e.specific_date === dateStr && !!e.service_day_id && ids.includes(e.service_day_id))
        )
        return [
          ...filtered,
          ...answers.map((a) => ({
            user_id: "temp",
            specific_date: dateStr,
            service_day_id: a.serviceDayId,
            is_available: a.value,
          })),
        ]
      })
    },
    onError: () => {
      window.alert("Não foi possível salvar.")
      queryClient.invalidateQueries({ queryKey: monthKey })
    },
    onSettled: (_data, _error, { dateStr, answers }) => {
      savingKeys(answers.map((a) => `${dateStr}-${a.serviceDayId}`), false)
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
    eveningServices,
    hasDoubleShift: eveningServices.length > 1,
    hasEveningChoice: eveningServices.length > 1 && !!routineData?.servesElsewhere,
    isEditableMonth,
    handlePrevMonth,
    handleNextMonth,
    handleToggleException: (item: ExpandedCalendarItem, newValue: boolean) =>
      toggleExceptionMutation.mutate({ dateStr: item.dateStr, answers: withLinked(item.service.id, newValue) }),
    /** Answers every service of one day at once. */
    handleDayException: (dateStr: string, value: boolean) =>
      toggleExceptionMutation.mutate({
        dateStr,
        answers: expandedCalendar
          .filter((item) => item.dateStr === dateStr)
          .map((item) => ({ serviceDayId: item.service.id, value })),
      }),
    handleToggleRoutine: (serviceDayId: string, value: boolean) =>
      toggleRoutineMutation.mutate(withLinked(serviceDayId, value)),
    handleEveningRoutine: (values: boolean[]) =>
      toggleRoutineMutation.mutate(eveningServices.map((s, i) => ({ serviceDayId: s.id, value: values[i] }))),
    handleEveningException: (dateStr: string, values: boolean[]) =>
      toggleExceptionMutation.mutate({
        dateStr,
        answers: eveningServices.map((s, i) => ({ serviceDayId: s.id, value: values[i] })),
      }),
  }
}
