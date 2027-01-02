"use client"

import { use, useState } from "react"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Loading } from "@/components/loading"
import { MemberAvatar } from "@/components/MemberAvatar"
import { AvailabilityLegend, availabilityDays, MonthCalendar } from "@/components/month-calendar"
import { List, MonthNav, pillClass, pillRowClass, pressableRowClass, rowClass, RowContent, Tag } from "@/components/page"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useDepartmentReport } from "@/features/departments/useDepartmentReport"
import { normalizeSearch } from "@/lib/search"
import { cn } from "@/lib/utils"
import type { VolunteerReportRow } from "@/types/department-report"

type SortMode = "name" | "scheduled" | "available"

const SORT_OPTIONS: { mode: SortMode; label: string }[] = [
  { mode: "name", label: "Nome" },
  { mode: "scheduled", label: "Mais escalados" },
  { mode: "available", label: "Mais disponíveis" },
]

const sorters: Record<SortMode, (a: VolunteerReportRow, b: VolunteerReportRow) => number> = {
  name: () => 0,
  scheduled: (a, b) => b.timesScheduled - a.timesScheduled,
  available: (a, b) => b.timesAvailable - a.timesAvailable,
}

export default function DepartmentReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ member?: string }>
}) {
  const { id: departmentId } = use(params)
  // Members link straight to one person.
  const { member: linkedMemberId } = use(searchParams)
  const {
    loading,
    isLeader,
    month,
    hasPrevMonth,
    hasNextMonth,
    prevMonth,
    nextMonth,
    getRowsForMonth,
    getServicesCountForMonth,
    getDailyAvailabilityForMember,
    getScheduleForMember,
  } = useDepartmentReport(departmentId)

  const [search, setSearch] = useState("")
  const [sortMode, setSortMode] = useState<SortMode>("name")
  const [selectedId, setSelectedId] = useState(linkedMemberId ?? null)
  const [open, setOpen] = useState(!!linkedMemberId)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  if (loading) return <Loading />
  if (!isLeader) {
    return <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">Somente líderes do departamento podem ver o relatório.</p>
  }

  const rows = getRowsForMonth(month.key)
  const shown = rows
    .filter((row) => normalizeSearch(row.fullName).includes(normalizeSearch(search)))
    .sort((a, b) => sorters[sortMode](a, b) || a.fullName.localeCompare(b.fullName))
  // The report of a department includes the ones inside it.
  const hasManyTeams = new Set(rows.map((row) => row.departmentName)).size > 1
  const servicesCount = getServicesCountForMonth(month.key)

  const selected = rows.find((row) => row.memberId === selectedId)
  const availability = selected ? getDailyAvailabilityForMember(selected.userId, month.key) : []
  const schedule = selected ? getScheduleForMember(selected.memberId, month.key) : []
  const days = availabilityDays(availability)
  for (const { schedule_date } of schedule) {
    const day = days.get(schedule_date)
    if (day) days.set(schedule_date, { ...day, outlined: true, label: `${day.label}, escalado` })
  }

  const showPrev = () => {
    setSelectedDay(null)
    prevMonth()
  }
  const showNext = () => {
    setSelectedDay(null)
    nextMonth()
  }
  const monthNav = (
    <MonthNav month={month.date} hasPrev={hasPrevMonth} hasNext={hasNextMonth} onPrev={showPrev} onNext={showNext} />
  )

  return (
    <div>
      {monthNav}
      <p className="mt-1 mb-4 text-center text-sm text-muted-foreground">
        {servicesCount === 1 ? "1 culto" : `${servicesCount} cultos`}
      </p>
      <Input aria-label="Buscar por nome" placeholder="Buscar por nome" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className={cn(pillRowClass, "mt-2 mb-3")}>
        {SORT_OPTIONS.map(({ mode, label }) => (
          <button key={mode} aria-pressed={sortMode === mode} className={pillClass(sortMode === mode)} onClick={() => setSortMode(mode)}>
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">Ninguém com esse nome.</p>
      ) : (
        <List>
          {shown.map((row) => (
            <button
              key={row.memberId}
              className={pressableRowClass}
              onClick={() => {
                setSelectedId(row.memberId)
                setSelectedDay(null)
                setOpen(true)
              }}
            >
              <MemberAvatar name={row.fullName} />
              <RowContent
                title={row.fullName}
                detail={`${hasManyTeams ? `${row.departmentName}, podia` : "Podia"} em ${row.timesAvailable} de ${row.servicesInMonth}`}
              />
              <span className="shrink-0 text-right">
                <span className="block text-xl leading-tight font-bold">{row.timesScheduled}</span>
                <span className="block text-[13px] text-muted-foreground">{row.timesScheduled === 1 ? "escala" : "escalas"}</span>
              </span>
            </button>
          ))}
        </List>
      )}

      <Dialog open={open && !!selected} onOpenChange={setOpen}>
        <DialogContent>
          <div>
            <DialogTitle>{selected?.fullName}</DialogTitle>
            <DialogDescription className="mt-1">{selected?.departmentName}</DialogDescription>
          </div>
          {monthNav}
          <div className="grid grid-cols-2 gap-2">
            {[
              { value: selected?.timesScheduled, label: "escalado" },
              { value: selected?.timesAvailable, label: "disponível" },
            ].map(({ value, label }) => (
              <p key={label} className="rounded-lg bg-card p-4 text-muted-foreground">
                <span className="block text-2xl font-bold text-foreground">{value}</span>
                de {servicesCount} cultos {label}
              </p>
            ))}
          </div>
          <div className="rounded-lg bg-card p-4">
            <MonthCalendar
              month={month.date}
              days={days}
              onSelect={setSelectedDay}
              onPrev={hasPrevMonth ? showPrev : undefined}
              onNext={hasNextMonth ? showNext : undefined}
            />
            <AvailabilityLegend>
              <span className="rounded-full px-2.5 py-0.5 text-[13px] font-semibold ring-2 ring-link ring-inset">Escalado</span>
            </AvailabilityLegend>
          </div>
          {selectedDay ? (
            <div>
              <p className="mb-2 text-base font-bold first-letter:uppercase">
                {format(parseISO(selectedDay), "EEEE, d 'de' MMMM", { locale: ptBR })}
              </p>
              <List>
                {availability
                  .filter((item) => item.dateStr === selectedDay)
                  .map((item) => (
                    <div key={item.key} className={cn(rowClass, "flex-wrap")}>
                      <RowContent title={item.service.name} />
                      {schedule
                        .filter((entry) => entry.schedule_date === selectedDay && entry.service_day_id === item.service.id)
                        .map((entry, index) => (
                          <Tag key={index} tone="link">{entry.department_functions?.name ?? "Escalado"}</Tag>
                        ))}
                      <Tag tone={item.isAvailable ? "success" : "destructive"}>{item.isAvailable ? "Podia" : "Não podia"}</Tag>
                    </div>
                  ))}
              </List>
            </div>
          ) : (
            <p className="text-center text-muted-foreground">Toque em um dia para ver cada culto.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
