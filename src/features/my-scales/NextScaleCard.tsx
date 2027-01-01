"use client"

import { useState } from "react"
import { Users } from "lucide-react"
import { differenceInCalendarDays, format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { serviceHour } from "@/lib/service-name"
import { TeamDialog } from "./TeamDialog"
import type { ScaleGroup } from "@/types/my-scales"

export function NextScaleCard({ scale, today }: { scale: ScaleGroup | null; today: string }) {
  const [open, setOpen] = useState(false)

  if (!scale) {
    return (
      <section className="rounded-[28px] bg-primary p-5 text-primary-foreground">
        <h2 className="text-2xl font-bold tracking-tight">Nenhuma escala marcada</h2>
        <p className="mt-1 text-primary-foreground/90">Quando um líder escalar você, aparece aqui.</p>
      </section>
    )
  }

  const date = parseISO(scale.schedule_date)
  const days = differenceInCalendarDays(date, parseISO(today))
  const weekday = format(date, "EEEE", { locale: ptBR }).replace("-feira", "")
  const hasHour = !!serviceHour(scale.services)

  return (
    <section className="rounded-[28px] bg-primary p-5 text-primary-foreground">
      <h2 className="text-[15px] text-primary-foreground/90">
        Sua próxima escala, {days === 0 ? "hoje" : days === 1 ? "amanhã" : `em ${days} dias`}
      </h2>
      <p className="mt-1.5 text-3xl leading-tight font-bold tracking-tight first-letter:uppercase">
        {weekday}
        {hasHour && `, ${scale.services}`}
      </p>
      <p className="mt-1 text-primary-foreground/90">
        {scale.department_functions?.name} em {scale.departments?.name}
      </p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-sm text-primary-foreground/90">
          {format(date, "d 'de' MMMM", { locale: ptBR })}
          {!hasHour && scale.services && `, ${scale.services}`}
        </p>
        <Button className="bg-white text-[#1b3fae] hover:bg-white/90" onClick={() => setOpen(true)}>
          <Users /> Ver equipe
        </Button>
      </div>
      <TeamDialog scale={scale} open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
