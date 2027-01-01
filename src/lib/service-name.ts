/** The hour in a service name ("Culto de Celebração - 17h" gives "17h"). service_days has no time column. */
export function serviceHour(name?: string | null) {
  const hour = /\b(\d{1,2})\s*(h|:)/i.exec(name ?? "")?.[1]
  return hour ? `${hour}h` : null
}

/** Short enough for small buttons: the hour, or the name without "Culto de". */
export function shortServiceName(name?: string | null) {
  return serviceHour(name) ?? (name ?? "").replace(/^culto\s+d[aeo]s?\s+/i, "")
}
