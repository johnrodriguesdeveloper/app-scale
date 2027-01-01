"use client"

import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, Info, Loader2, Lock } from "lucide-react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { EveningChoice } from "@/features/availability/EveningChoice"
import { fullDayNames, useAvailability } from "@/features/availability/useAvailability"

export default function AvailabilityPage() {
  const router = useRouter()

  const {
    currentMonth,
    serviceDays,
    availability,
    expandedCalendar,
    loading,
    saving,
    eveningServices,
    hasDoubleShift,
    hasEveningChoice,
    isEditableMonth,
    dayOfMonth,
    handlePrevMonth,
    handleNextMonth,
    handleToggleException,
    handleToggleRoutine,
    handleEveningRoutine,
    handleEveningException,
  } = useAvailability()

  const isEvening = (serviceId: string) => hasEveningChoice && eveningServices.some((s) => s.id === serviceId)
  const eveningHours = eveningServices.map((s) => s.hour)
  // The evening services share one entry, in the place of whichever comes first.
  const firstEveningId = serviceDays.find((day) => isEvening(day.id))?.id

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center border-b border-border bg-card px-4 py-6">
        <button onClick={() => router.back()} className="mr-4">
          <ArrowLeft className="size-6 text-primary" />
        </button>
        <h1 className="text-xl font-bold">Minha Disponibilidade</h1>
      </div>

      <div className="mx-auto max-w-2xl p-4">
        {dayOfMonth > 20 && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3">
            <Info className="mt-0.5 size-[18px] shrink-0 text-primary" />
            <div className="flex-1">
              <p className="mb-1 text-xs font-bold text-primary">Período de escala fechado</p>
              <p className="text-xs text-primary">
                Como hoje é dia {dayOfMonth} (passou do dia 20), a escala do próximo mês já está
                sendo fechada. Você está definindo a disponibilidade para o mês subsequente.
              </p>
            </div>
          </div>
        )}

        {isEditableMonth ? (
          <div className="mb-6 flex items-center justify-center gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3">
            <AlertCircle className="size-4 text-warning" />
            <p className="text-xs font-medium text-warning">
              Ajustes abaixo sobrepõem a rotina padrão.
            </p>
          </div>
        ) : (
          <div className="mb-6 flex items-center justify-center gap-2 rounded-xl border border-border bg-muted p-3">
            <Lock className="size-4 text-muted-foreground" />
            <p className="text-xs font-medium text-muted-foreground">
              Você está vendo um mês passado — somente leitura.
            </p>
          </div>
        )}

        {hasDoubleShift && isEditableMonth && (
          <div className="mb-6 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/10 p-3">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="text-xs font-medium text-primary">
              {hasEveningChoice
                ? "O louvor precisa de você nos cultos das 17h e das 19h de domingo. Se puder só em um, você fica fora da escala do louvor e continua disponível para os outros departamentos."
                : "Quem toca no domingo à noite toca nos cultos das 17h e das 19h. Ao mudar um, o outro muda junto."}
            </p>
          </div>
        )}

        <h2 className="mb-3 text-lg font-bold">Rotina Semanal (Padrão)</h2>
        <div className="mb-8 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          {serviceDays.map((day, index) => {
            const isRoutineOn = (id: string) =>
              availability.find((r) => r.service_day_id === id)?.is_available !== false

            if (isEvening(day.id)) {
              if (day.id !== firstEveningId) return null
              return (
                <div key={day.id} className="border-b border-border p-4">
                  <p className="text-base font-bold">{fullDayNames[day.day_of_week]}</p>
                  <p className="mb-3 text-sm text-muted-foreground">Cultos da noite</p>
                  <EveningChoice
                    label="Rotina de domingo à noite"
                    hours={eveningHours}
                    value={eveningServices.map((s) => isRoutineOn(s.id))}
                    disabled={!isEditableMonth || !!saving[day.id]}
                    partialNotice="Você não entra na escala do louvor nos domingos à noite."
                    onChange={handleEveningRoutine}
                  />
                </div>
              )
            }

            const isOn = isRoutineOn(day.id)
            return (
              <div
                key={day.id}
                className={cn(
                  "flex items-center justify-between p-4",
                  index < serviceDays.length - 1 && "border-b border-border"
                )}
              >
                <div>
                  <p className="text-base font-bold">{fullDayNames[day.day_of_week]}</p>
                  <p className="text-sm text-muted-foreground">{day.name}</p>
                </div>
                <Switch
                  checked={isOn}
                  disabled={!isEditableMonth || saving[day.id]}
                  onCheckedChange={(val) => handleToggleRoutine(day.id, val)}
                />
              </div>
            )
          })}
        </div>

        <div className="mb-4 mt-2 flex items-center justify-between">
          <button onClick={handlePrevMonth} className="rounded-full bg-muted p-2">
            <ChevronLeft className="size-5" />
          </button>
          <p className="text-lg font-bold capitalize">
            {format(currentMonth, "MMMM yyyy", { locale: ptBR })}
          </p>
          <button onClick={handleNextMonth} className="rounded-full bg-muted p-2">
            <ChevronRight className="size-5" />
          </button>
        </div>

        <div className="pb-10">
          {expandedCalendar.map((item) => {
            const evening = isEvening(item.service.id)
            if (evening && item.service.id !== firstEveningId) return null
            const answers = evening
              ? eveningServices.map(
                  (s) => !!expandedCalendar.find((i) => i.dateStr === item.dateStr && i.service.id === s.id)?.isAvailable
                )
              : [item.isAvailable]
            const isAvailable = answers.some(Boolean)
            const status = !isAvailable
              ? "Indisponível"
              : answers.every(Boolean)
                ? "Disponível"
                : `Só às ${eveningHours[answers.indexOf(true)]}`

            return (
              <div
                key={item.key}
                className={cn(
                  "mb-3 rounded-xl border bg-card p-3 shadow-sm",
                  isAvailable ? "border-border" : "border-destructive/30 bg-destructive/10"
                )}
              >
                <div className="flex items-center">
                  <div
                    className={cn(
                      "mr-4 flex size-14 flex-col items-center justify-center rounded-lg",
                      isAvailable ? "bg-muted" : "bg-destructive/10"
                    )}
                  >
                    <p
                      className={cn(
                        "text-xs font-bold uppercase",
                        isAvailable ? "text-muted-foreground" : "text-destructive"
                      )}
                    >
                      {format(item.date, "EEE", { locale: ptBR })}
                    </p>
                    <p className={cn("text-xl font-bold", !isAvailable && "text-destructive")}>
                      {format(item.date, "dd")}
                    </p>
                  </div>

                  <div className="mr-2 flex-1">
                    <p className="text-base font-semibold">{evening ? "Cultos da noite" : item.service.name}</p>
                    <p
                      className={cn(
                        "text-xs font-medium",
                        isAvailable ? "text-success" : "text-destructive"
                      )}
                    >
                      {status}
                    </p>
                  </div>

                  {evening ? null : saving[item.key] ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : isEditableMonth ? (
                    <Switch
                      checked={item.isAvailable}
                      onCheckedChange={(val) => handleToggleException(item, val)}
                    />
                  ) : null}
                </div>

                {evening && isEditableMonth && (
                  <div className="mt-3">
                    <EveningChoice
                      label={`Domingo à noite, dia ${format(item.date, "dd/MM")}`}
                      hours={eveningHours}
                      value={answers}
                      disabled={!!saving[item.key]}
                      partialNotice="Você não entra na escala do louvor neste domingo à noite."
                      onChange={(values) => handleEveningException(item.dateStr, values)}
                    />
                  </div>
                )}
              </div>
            )
          })}

          {expandedCalendar.length === 0 && (
            <p className="mt-4 text-center text-muted-foreground">Nenhum evento neste mês.</p>
          )}
        </div>
      </div>
    </div>
  )
}
