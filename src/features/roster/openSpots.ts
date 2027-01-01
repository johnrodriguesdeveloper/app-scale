import { addDays, format, getDay, parseISO } from "date-fns"
import { getSundayEveningServices } from "@/features/availability/eveningServices"
import type { ServiceDay } from "@/types/schedule"

export const OPEN_SPOTS_DAYS = 7

interface LedDepartment {
  id: string
  is_double_shift_sunday: boolean | null
  department_functions: { id: string }[]
}

interface FilledSpot {
  department_id: string
  function_id: string
  service_day_id: string | null
  schedule_date: string
}

/** Spots still empty in the week starting at `today`. Both services of a double shift are one spot, as in the roster. */
export function countOpenSpots(department: LedDepartment, serviceDays: ServiceDay[], rosters: FilledSpot[], today: string) {
  const filled = new Set(
    rosters
      .filter((roster) => roster.department_id === department.id)
      .map((roster) => `${roster.schedule_date} ${roster.service_day_id} ${roster.function_id}`)
  )
  const evening = department.is_double_shift_sunday ? getSundayEveningServices(serviceDays).map((s) => s.id) : []

  let open = 0
  for (let offset = 0; offset < OPEN_SPOTS_DAYS; offset++) {
    const date = addDays(parseISO(today), offset)
    const dateStr = format(date, "yyyy-MM-dd")
    const services = serviceDays.filter((service) => service.day_of_week === getDay(date)).map((service) => service.id)
    const columns = services.filter((id) => !evening.includes(id)).map((id) => [id])
    const together = services.filter((id) => evening.includes(id))
    if (together.length) columns.push(together)
    for (const ids of columns) {
      for (const func of department.department_functions) {
        if (!ids.every((id) => filled.has(`${dateStr} ${id} ${func.id}`))) open++
      }
    }
  }
  return open
}
