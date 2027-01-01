import { getSundayEveningServices } from "@/features/availability/eveningServices"
import { serviceHour, shortServiceName } from "@/lib/service-name"
import type { Scale, ScaleGroup } from "@/types/my-scales"

export const SCALE_COLUMNS =
  "id, schedule_date, department_id, service_day_id, department_functions(name), departments(name, is_double_shift_sunday), service_days(id, name, day_of_week), department_members!inner(user_id)"

/** Joins the two evening services of a double shift, and sorts by date and hour. */
export function groupScales(scales: Scale[]): ScaleGroup[] {
  const groups = new Map<string, Scale[]>()
  for (const scale of scales) {
    const isDoubleShift =
      scale.departments?.is_double_shift_sunday &&
      scale.service_days &&
      getSundayEveningServices([scale.service_days]).length > 0
    const key = isDoubleShift
      ? `${scale.schedule_date} ${scale.department_id} ${scale.department_functions?.name}`
      : scale.id
    groups.set(key, [...(groups.get(key) ?? []), scale])
  }

  const hour = (scale: Scale) => parseInt(serviceHour(scale.service_days?.name) ?? "0")
  return [...groups.values()]
    .map((group) => {
      const sorted = group.sort((a, b) => hour(a) - hour(b))
      return {
        ...sorted[0],
        serviceDayIds: sorted.flatMap((scale) => scale.service_day_id ?? []),
        services: sorted.map((scale) => shortServiceName(scale.service_days?.name)).join(" e "),
      }
    })
    .sort((a, b) => a.schedule_date.localeCompare(b.schedule_date) || hour(a) - hour(b))
}
