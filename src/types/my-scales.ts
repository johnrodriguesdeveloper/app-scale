import type { ServiceDay } from "./schedule"

export interface Scale {
  id: string
  schedule_date: string
  department_id: string
  service_day_id: string | null
  department_functions: { name: string } | null
  departments: { name: string; is_double_shift_sunday: boolean | null } | null
  service_days: ServiceDay | null
  department_members: { user_id: string }
}

/** What the person sees as one entry: a double shift covers both evening services. */
export interface ScaleGroup extends Scale {
  serviceDayIds: string[]
  /** "17h e 19h", or the name of the service. */
  services: string
}

export interface TeamMember {
  id: string
  function_name: string
  member_name: string
  is_me: boolean
  member_phone: string | null
}
