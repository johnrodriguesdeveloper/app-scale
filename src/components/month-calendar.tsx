import { useRef, useState } from "react"
import { eachDayOfInterval, endOfMonth, format, getDay, isSameMonth, startOfMonth } from "date-fns"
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

// How far a finger moves before the calendar follows it, and before letting go changes the month.
const DRAG_FROM = 10
const SWIPE_FROM = 50

interface MonthCalendarProps {
  month: Date
  /** Days that can be pressed, by "yyyy-MM-dd". */
  days: Map<string, CalendarDay>
  onSelect: (dateStr: string) => void
  /** Called when a finger slides to another month. Leave out when there is none on that side. */
  onPrev?: () => void
  onNext?: () => void
}

export function MonthCalendar({ month, days, onSelect, onPrev, onNext }: MonthCalendarProps) {
  const grid = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; dx: number | null } | null>(null)
  const [shown, setShown] = useState({ month, enterFrom: "" })

  if (!isSameMonth(shown.month, month)) {
    setShown({ month, enterFrom: month > shown.month ? "slide-in-from-right-24" : "slide-in-from-left-24" })
  }

  const moveGrid = (transform: string, transition: string) => {
    if (grid.current) Object.assign(grid.current.style, { transform, transition })
  }
  const release = () => {
    drag.current = null
    moveGrid("", "transform 200ms ease-out")
  }

  return (
    // The negative margin lets the days slide up to the edge of the card around them.
    <div
      className="-mx-4 touch-pan-y overflow-x-clip px-4"
      onTouchStart={({ touches }) => {
        if (touches.length > 1) return release()
        drag.current = { x: touches[0].clientX, y: touches[0].clientY, dx: null }
      }}
      onTouchMove={({ touches }) => {
        const start = drag.current
        if (!start) return
        const dx = touches[0].clientX - start.x
        if (start.dx === null) {
          const dy = Math.abs(touches[0].clientY - start.y)
          if (Math.max(Math.abs(dx), dy) < DRAG_FROM) return
          if (dy >= Math.abs(dx)) return release()
        }
        start.dx = dx
        const hasMonth = dx > 0 ? onPrev : onNext
        moveGrid(`translateX(${hasMonth ? dx : dx / 5}px)`, "none")
      }}
      onTouchEnd={(event) => {
        const dx = drag.current?.dx
        release()
        if (dx == null) return
        // Keeps the day under the finger from being pressed.
        event.preventDefault()
        if (Math.abs(dx) >= SWIPE_FROM) (dx > 0 ? onPrev : onNext)?.()
      }}
      onTouchCancel={release}
    >
      <div
        key={format(month, "yyyy-MM")}
        ref={grid}
        className={cn(
          "mx-auto grid max-w-sm grid-cols-7 gap-1.5 text-center",
          shown.enterFrom && "animate-in fade-in-0 duration-250 ease-out motion-reduce:animate-none",
          shown.enterFrom
        )}
      >
        {["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => (
          <span key={index} aria-hidden className="py-1 text-[13px] text-muted-foreground">{day}</span>
        ))}
        {eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }).map((date, index) => {
          const dateStr = format(date, "yyyy-MM-dd")
          const day = days.get(dateStr)
          const style = {
            className: cn(
              "flex aspect-square items-center justify-center rounded-lg text-base font-semibold",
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
