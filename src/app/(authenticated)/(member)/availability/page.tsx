"use client"

import { useState } from "react"
import { Info } from "lucide-react"
import { format, parseISO, subMonths } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Loading } from "@/components/loading"
import { AvailabilityLegend, availabilityDays, MonthCalendar } from "@/components/month-calendar"
import { List, MonthNav, Page, rowClass, RowContent, SectionTitle, Tag } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { EveningChoice } from "@/features/availability/EveningChoice"
import { fullDayNames, useAvailability } from "@/features/availability/useAvailability"
import { AVAILABILITY_DEADLINE_DAY } from "@/utils/getTargetMonthDate"

export default function AvailabilityPage() {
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
    handlePrevMonth,
    handleNextMonth,
    handleToggleException,
    handleDayException,
    handleToggleRoutine,
    handleEveningRoutine,
    handleEveningException,
  } = useAvailability()
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [dayOpen, setDayOpen] = useState(false)

  if (loading) return <Page title="Minha disponibilidade"><Loading /></Page>

  // Both services of a double shift share one entry, in the place of whichever comes first.
  const isEvening = (serviceId: string) => hasDoubleShift && eveningServices.some((s) => s.id === serviceId)
  const eveningHours = eveningServices.map((s) => s.hour)
  const eveningLabel = `Cultos das ${eveningHours.join(" e das ")}`
  const withoutRepeatedEvening = <T,>(items: T[], getServiceId: (item: T) => string) => {
    const first = items.find((item) => isEvening(getServiceId(item)))
    return items.filter((item) => item === first || !isEvening(getServiceId(item)))
  }

  const unavailable = expandedCalendar.filter((item) => !item.isAvailable).length
  const dayItems = expandedCalendar.filter((item) => item.dateStr === selectedDay)
  const isDayOff = dayItems.every((item) => !item.isAvailable)
  const isSavingDay = dayItems.some((item) => saving[item.key])

  const selectDay = (dateStr: string) => {
    const items = expandedCalendar.filter((item) => item.dateStr === dateStr)
    if (isEditableMonth && items.length === 1) {
      if (!saving[items[0].key]) handleToggleException(items[0], !items[0].isAvailable)
      return
    }
    setSelectedDay(dateStr)
    setDayOpen(true)
  }

  return (
    <Page
      title="Minha disponibilidade"
      subtitle={
        isEditableMonth
          ? "Toque nos dias em que não pode servir. Salva sozinho."
          : "Mês encerrado. Toque em um dia para ver o que você marcou."
      }
    >
      <MonthNav month={currentMonth} onPrev={handlePrevMonth} onNext={handleNextMonth} />
      <div className="mt-3 rounded-3xl bg-card p-4">
        <MonthCalendar
          month={currentMonth}
          days={availabilityDays(expandedCalendar)}
          onSelect={selectDay}
          onPrev={handlePrevMonth}
          onNext={handleNextMonth}
        />
        <AvailabilityLegend />
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-muted-foreground">
        {expandedCalendar.length === 0
          ? "Nenhum culto neste mês."
          : unavailable
            ? `Você ${isEditableMonth ? "não pode" : "não podia"} em ${unavailable} de ${expandedCalendar.length} cultos.`
            : `Você ${isEditableMonth ? "pode" : "podia"} em todos os ${expandedCalendar.length} cultos.`}
        {isEditableMonth &&
          ` Dá para mudar até ${AVAILABILITY_DEADLINE_DAY} de ${format(subMonths(currentMonth, 1), "MMMM", { locale: ptBR })}.`}
      </p>

      {hasDoubleShift && isEditableMonth && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-primary/15 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-link" />
          <p>
            {hasEveningChoice
              ? `O louvor precisa de você nos cultos das ${eveningHours.join(" e das ")} de domingo. Se puder só em um, você fica fora da escala do louvor e continua disponível para as outras equipes.`
              : `Quem toca no domingo à noite toca nos cultos das ${eveningHours.join(" e das ")}. Por isso a resposta é uma só.`}
          </p>
        </div>
      )}

      {isEditableMonth && serviceDays.length > 0 && (
        <>
          <SectionTitle>Toda semana</SectionTitle>
          <p className="-mt-2 mb-3 text-sm text-muted-foreground">
            Vale para todos os meses abertos. Mudar aqui apaga o que você marcou, dia a dia, nesse dia da semana.
          </p>
          <List>
            {withoutRepeatedEvening(serviceDays, (day) => day.id).map((day) => {
              const isOn = (id: string) => availability.find((r) => r.service_day_id === id)?.is_available !== false
              const evening = isEvening(day.id)
              const title = evening ? eveningLabel : day.name
              const weekday = fullDayNames[day.day_of_week]
              if (evening && hasEveningChoice) {
                return (
                  <div key={day.id} className="px-4 py-3">
                    <div className="mb-3"><RowContent title={title} detail={weekday} /></div>
                    <EveningChoice
                      label="Domingo à noite, toda semana"
                      hours={eveningHours}
                      value={eveningServices.map((s) => isOn(s.id))}
                      disabled={!!saving[day.id]}
                      partialNotice="Você não entra na escala do louvor nos domingos à noite."
                      onChange={handleEveningRoutine}
                    />
                  </div>
                )
              }
              return (
                <div key={day.id} className={rowClass}>
                  <RowContent title={title} detail={weekday} />
                  <Switch
                    aria-label={`${title}, toda semana`}
                    checked={evening ? eveningServices.every((s) => isOn(s.id)) : isOn(day.id)}
                    disabled={saving[day.id]}
                    onCheckedChange={(value) => handleToggleRoutine(day.id, value)}
                  />
                </div>
              )
            })}
          </List>
        </>
      )}

      <Dialog open={dayOpen} onOpenChange={setDayOpen}>
        <DialogContent>
          <div>
            <DialogTitle className="first-letter:uppercase">
              {selectedDay && format(parseISO(selectedDay), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </DialogTitle>
            <DialogDescription className="mt-1">
              {isEditableMonth ? "Em quais cultos você pode servir?" : "O que você marcou"}
            </DialogDescription>
          </div>
          <List>
            {(isEditableMonth ? withoutRepeatedEvening(dayItems, (item) => item.service.id) : dayItems).map((item) => {
              const evening = isEvening(item.service.id)
              const title = evening && isEditableMonth ? eveningLabel : item.service.name
              const answers = evening
                ? eveningServices.map((s) => !!dayItems.find((other) => other.service.id === s.id)?.isAvailable)
                : [item.isAvailable]
              if (!isEditableMonth) {
                return (
                  <div key={item.key} className={rowClass}>
                    <RowContent title={title} />
                    <Tag tone={item.isAvailable ? "success" : "destructive"}>{item.isAvailable ? "Podia" : "Não podia"}</Tag>
                  </div>
                )
              }
              if (evening && hasEveningChoice) {
                return (
                  <div key={item.key} className="px-4 py-3">
                    <p className="mb-3 text-base font-semibold">{title}</p>
                    <EveningChoice
                      label={`Domingo à noite, dia ${format(item.date, "dd/MM")}`}
                      hours={eveningHours}
                      value={answers}
                      disabled={!!saving[item.key]}
                      partialNotice="Você não entra na escala do louvor neste domingo à noite."
                      onChange={(values) => handleEveningException(item.dateStr, values)}
                    />
                  </div>
                )
              }
              return (
                <div key={item.key} className={rowClass}>
                  <RowContent title={title} />
                  <Switch
                    aria-label={title ?? undefined}
                    checked={answers.every(Boolean)}
                    disabled={saving[item.key]}
                    onCheckedChange={(value) => handleToggleException(item, value)}
                  />
                </div>
              )
            })}
          </List>
          {isEditableMonth && selectedDay && (
            <Button variant="secondary" size="lg" disabled={isSavingDay} onClick={() => handleDayException(selectedDay, isDayOff)}>
              {isDayOff ? "Posso o dia todo" : "Não posso o dia todo"}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </Page>
  )
}
