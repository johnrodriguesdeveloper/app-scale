import { eachDayOfInterval, endOfMonth, format, getDay, startOfMonth } from "date-fns"
import { Tag } from "@/components/page"
import { cn } from "@/lib/utils"
import type { ExpandedCalendarItem } from "@/types/availability"

const tones = {
  all: "bg-success/15 text-success",
  part: "bg-warning-soft text-warning",
  none: "bg-destructive/15 text-destructive line-through",
  scheduled: "bg-primary text-primary-foreground",
}

export interface CalendarDay {
  tone: keyof typeof tones
  /** Read after the date by screen readers. */
  label: string
  outlined?: boolean
}

interface MonthCalendarProps {
  month: Date
  /** Days that can be pressed, by "yyyy-MM-dd". */
  days: Map<string, CalendarDay>
  onSelect: (dateStr: string) => void
}

export function MonthCalendar({ month, days, onSelect }: MonthCalendarProps) {
  return (
    <div className="mx-auto grid max-w-sm grid-cols-7 gap-1.5 text-center">
      {["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => (
        <span key={index} aria-hidden className="py-1 text-[13px] text-muted-foreground">{day}</span>
      ))}
      {eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }).map((date, index) => {
        const dateStr = format(date, "yyyy-MM-dd")
        const day = days.get(dateStr)
        const style = {
          className: cn(
            "flex aspect-square items-center justify-center rounded-xl text-base font-semibold",
            day ? tones[day.tone] : "text-muted-foreground/70",
            day && "transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            day?.outlined && "ring-2 ring-link ring-inset"
          ),
          style: index === 0 ? { gridColumnStart: getDay(date) + 1 } : undefined,
        }
        const number = format(date, "d")
        return day ? (
          <button key={dateStr} type="button" aria-label={`Dia ${number}, ${day.label}`} onClick={() => onSelect(dateStr)} {...style}>
            {number}
          </button>
        ) : (
          <span key={dateStr} {...style}>{number}</span>
        )
      })}
    </div>
  )
}

/** One calendar day for each date with a service, colored by how much of it the person can serve. */
export function availabilityDays(items: ExpandedCalendarItem[]) {
  const days = new Map<string, CalendarDay>()
  for (const { dateStr } of items) {
    if (days.has(dateStr)) continue
    const answers = items.filter((item) => item.dateStr === dateStr).map((item) => item.isAvailable)
    days.set(
      dateStr,
      answers.every(Boolean)
        ? { tone: "all", label: "pode" }
        : answers.some(Boolean)
          ? { tone: "part", label: "pode em parte do dia" }
          : { tone: "none", label: "não pode" }
    )
  }
  return days
}

export function AvailabilityLegend({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mt-4 flex flex-wrap justify-center gap-1.5">
      <Tag tone="success">Pode</Tag>
      <Tag tone="warning">Parte do dia</Tag>
      <Tag tone="destructive">Não pode</Tag>
      {children}
    </div>
  )
}
