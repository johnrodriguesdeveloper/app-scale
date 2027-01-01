import type { ServiceDay } from "@/types/schedule"

// service_days has no time column; the hour is only part of the name.
const SUNDAY_EVENING_NAME = /\b(17|19)\s*(h|:)/i

/** Sunday evening services; whoever serves in a double-shift department serves at all of them. */
export function getSundayEveningServices(serviceDays: ServiceDay[]) {
  return serviceDays
    .flatMap((service) => {
      const hour = service.day_of_week === 0 && SUNDAY_EVENING_NAME.exec(service.name ?? "")?.[1]
      return hour ? [{ id: service.id, hour: `${hour}h` }] : []
    })
    .sort((a, b) => a.hour.localeCompare(b.hour))
}
