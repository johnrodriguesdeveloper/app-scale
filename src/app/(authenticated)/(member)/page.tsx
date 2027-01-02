import { addDays, format, parseISO, subMonths } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Camera, Car, CircleCheck, Search, UserPlus, Users } from "lucide-react"
import { BirthdayCard } from "@/components/home/birthday-card"
import { MemberAvatar } from "@/components/MemberAvatar"
import { MemberLink as Link } from "@/components/nav/member-link"
import { NotificationShortcut } from "@/components/nav/notification-shortcut"
import { LinkRow, List, Page, SectionTitle } from "@/components/page"
import { groupScales, SCALE_COLUMNS } from "@/features/my-scales/groupScales"
import { NextScaleCard } from "@/features/my-scales/NextScaleCard"
import { countOpenSpots, OPEN_SPOTS_DAYS } from "@/features/roster/openSpots"
import { CarCard } from "@/features/vehicles/CarCard"
import { getAuthenticatedClient } from "@/lib/supabase/server"
import { getTodayDateStr } from "@/lib/today"
import { AVAILABILITY_DEADLINE_DAY, getTargetMonthDate } from "@/utils/getTargetMonthDate"

export default async function HomePage() {
  const { supabase, user } = await getAuthenticatedClient()
  const today = getTodayDateStr()
  const lastDay = format(addDays(parseISO(today), OPEN_SPOTS_DAYS - 1), "yyyy-MM-dd")
  const [
    { data: profile },
    { data: scales },
    { data: birthdayPeople },
    { data: requests },
    { data: leads },
    { data: serviceDays },
    { data: filled },
    vehicle,
    { data: canSearchPlates },
    { data: own },
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url").eq("user_id", user.id).single(),
    supabase
      .from("rosters")
      .select(SCALE_COLUMNS)
      .eq("department_members.user_id", user.id)
      .gte("schedule_date", today)
      .order("schedule_date", { ascending: true })
      // Enough for every service of the first day.
      .limit(10),
    // Names only: the phone comes empty for anyone the user may not contact.
    supabase.rpc("birthdays_today"),
    // Leaders and admins only see requests they can answer.
    supabase.from("department_join_requests").select("department_id, departments(name)").neq("user_id", user.id),
    supabase
      .from("department_leaders")
      .select("departments!inner(id, name, is_double_shift_sunday, department_functions(id))")
      .eq("user_id", user.id),
    supabase.from("service_days").select("id, name, day_of_week"),
    supabase
      .from("rosters")
      .select("department_id, function_id, service_day_id, schedule_date, departments!inner(department_leaders!inner(user_id))")
      .eq("departments.department_leaders.user_id", user.id)
      .gte("schedule_date", today)
      .lte("schedule_date", lastDay),
    supabase.from("member_vehicles").select("plate, extra_plates").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("can_search_plates"),
    supabase.rpc("profile_contacts", { p_user_ids: [user.id] }),
  ])

  const userName = profile?.full_name?.split(" ")[0] || "Membro"
  const needsPhone = !!own && !own[0]?.phone
  const pending = new Map<string, { name?: string; count: number }>()
  for (const { department_id, departments } of requests ?? []) {
    pending.set(department_id, { name: departments?.name, count: (pending.get(department_id)?.count ?? 0) + 1 })
  }
  const openSpots = (leads ?? [])
    .map(({ departments }) => ({
      ...departments,
      // A failed request must not look like an empty roster.
      open: serviceDays && filled ? countOpenSpots(departments, serviceDays, filled, today) : 0,
    }))
    .filter(({ open }) => open > 0)
  const targetMonth = getTargetMonthDate(parseISO(today))

  return (
    <Page
      title={`Oi, ${userName}`}
      subtitle={
        <span className="inline-block first-letter:uppercase">
          {format(parseISO(today), "EEEE, d 'de' MMMM", { locale: ptBR })}
        </span>
      }
      action={
        <Link href="/profile" aria-label="Abrir perfil" className="rounded-full">
          <MemberAvatar avatarUrl={profile?.avatar_url} name={userName} className="size-11" />
        </Link>
      }
    >
      <div className="flex flex-col gap-3">
        <NextScaleCard scale={groupScales(scales ?? [])[0] ?? null} today={today} />
        {canSearchPlates && (
          <Link
            href="/plates"
            className="flex min-h-14 items-center gap-3 rounded-lg bg-card px-4 text-base font-semibold transition-colors hover:bg-muted"
          >
            <Car className="size-5 text-link" />
            <span className="flex-1">Buscar placa</span>
            <Search className="size-5 text-muted-foreground" />
          </Link>
        )}
        <BirthdayCard people={birthdayPeople ?? []} />
      </div>

      <SectionTitle>Para resolver</SectionTitle>
      <div className="flex flex-col gap-3">
        <CarCard
          answered={!!vehicle.error || (!!vehicle.data && !(vehicle.data.plate && needsPhone))}
          savedPlates={vehicle.data?.plate ? [vehicle.data.plate, ...vehicle.data.extra_plates] : []}
          needsPhone={needsPhone}
        />
        <List>
          {[...pending].map(([id, { name, count }]) => (
            <LinkRow
              key={id}
              href={`/departments/${id}/members`}
              icon={UserPlus}
              tone="warning"
              title={count === 1 ? "1 pedido de entrada" : `${count} pedidos de entrada`}
              detail={name}
            />
          ))}
          <LinkRow
            href="/availability"
            icon={CircleCheck}
            tone="warning"
            title={`Confira ${format(targetMonth, "MMMM", { locale: ptBR })}`}
            detail={`Diga quando não pode, até ${AVAILABILITY_DEADLINE_DAY} de ${format(subMonths(targetMonth, 1), "MMMM", { locale: ptBR })}`}
          />
          {openSpots.map(({ id, name, open }) => (
            <LinkRow
              key={id}
              href={`/departments/${id}/roster`}
              icon={Users}
              title={open === 1 ? "1 vaga aberta" : `${open} vagas abertas`}
              detail={`${name}, próximos ${OPEN_SPOTS_DAYS} dias`}
            />
          ))}
          {profile && !profile.avatar_url && (
            <LinkRow href="/profile" icon={Camera} title="Coloque sua foto" detail="Assim o departamento reconhece você com mais facilidade" />
          )}
          <NotificationShortcut isLeader={!!leads?.length} />
        </List>
      </div>
    </Page>
  )
}
