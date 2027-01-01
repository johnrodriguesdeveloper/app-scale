"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { addMonths, format, isSameMonth, parseISO, startOfMonth, subMonths } from "date-fns"
import { ptBR } from "date-fns/locale"
import { ChevronRight } from "lucide-react"
import { Loading } from "@/components/loading"
import { MonthCalendar, type CalendarDay } from "@/components/month-calendar"
import { List, MonthNav, Page, pressableRowClass, RowContent, SectionTitle } from "@/components/page"
import { TeamDialog } from "@/features/my-scales/TeamDialog"
import { myScalesQuery } from "@/features/my-scales/useMyScales"
import type { ScaleGroup } from "@/types/my-scales"

const countLabel = (count: number) => (count === 1 ? "1 escala" : `${count} escalas`)

export default function MyScalesPage() {
  const { data: scales, isPending } = useQuery(myScalesQuery)
  const currentMonth = startOfMonth(new Date())
  const [month, setMonth] = useState(currentMonth)
  const [selected, setSelected] = useState<ScaleGroup | null>(null)
  const [open, setOpen] = useState(false)
  // Someone may serve more than once on the same day.
  const [openDay, setOpenDay] = useState<string | null>(null)

  if (isPending) return <Page title="Agenda"><Loading /></Page>

  const all = scales ?? []
  const today = format(new Date(), "yyyy-MM-dd")
  const upcoming = all.filter((scale) => scale.schedule_date >= today)
  const shown = openDay ? all.filter((scale) => scale.schedule_date === openDay) : upcoming
  const inMonth = all.filter((scale) => isSameMonth(parseISO(scale.schedule_date), month))
  const days = new Map<string, CalendarDay>(
    inMonth.map((scale) => [scale.schedule_date, { tone: "scheduled", label: "ver escala" }])
  )
  const last = all.at(-1)
  const hasPrev = month > currentMonth
  const hasNext = !!last && startOfMonth(parseISO(last.schedule_date)) > month
  const showPrev = () => setMonth(subMonths(month, 1))
  const showNext = () => setMonth(addMonths(month, 1))

  const showTeam = (scale: ScaleGroup) => {
    setSelected(scale)
    setOpen(true)
  }

  return (
    <Page title="Agenda" subtitle={upcoming.length ? `${countLabel(upcoming.length)} pela frente` : undefined}>
      <MonthNav month={month} onPrev={showPrev} onNext={showNext} hasPrev={hasPrev} hasNext={hasNext} />
      <div className="mt-3 rounded-3xl bg-card p-4">
        <MonthCalendar
          month={month}
          days={days}
          onPrev={hasPrev ? showPrev : undefined}
          onNext={hasNext ? showNext : undefined}
          onSelect={(dateStr) => {
            const ofDay = all.filter((scale) => scale.schedule_date === dateStr)
            if (ofDay.length === 1) showTeam(ofDay[0])
            else setOpenDay(dateStr)
          }}
        />
      </div>

      <SectionTitle
        action={
          openDay && (
            <button className="min-h-9 font-semibold text-link" onClick={() => setOpenDay(null)}>Ver todas</button>
          )
        }
      >
        {openDay ? format(parseISO(openDay), "'Dia' d 'de' MMMM", { locale: ptBR }) : "Próximas"}
      </SectionTitle>
      {shown.length ? (
        <List>
          {shown.map((scale) => {
            const date = parseISO(scale.schedule_date)
            return (
              <button key={scale.id} className={pressableRowClass} onClick={() => showTeam(scale)}>
                <span className="w-12 shrink-0 rounded-xl bg-primary/15 py-1.5 text-center text-link">
                  <span className="block text-lg leading-tight font-bold">{format(date, "d")}</span>
                  <span className="block text-xs font-semibold">{format(date, "MMM", { locale: ptBR })}</span>
                </span>
                <RowContent
                  title={`${scale.department_functions?.name || "Sem função"} em ${scale.departments?.name}`}
                  detail={
                    <span className="inline-block first-letter:uppercase">
                      {[format(date, "EEEE", { locale: ptBR }).replace("-feira", ""), scale.services].filter(Boolean).join(", ")}
                    </span>
                  }
                />
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
            )
          })}
        </List>
      ) : (
        <p className="rounded-3xl bg-card p-6 text-center text-muted-foreground">
          Você não tem escalas marcadas para os próximos dias.
        </p>
      )}

      <TeamDialog scale={selected} open={open} onClose={() => setOpen(false)} />
    </Page>
  )
}
