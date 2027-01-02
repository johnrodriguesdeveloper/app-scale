"use client"

import { useState } from "react"
import { format, isSameWeek } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"

interface RosterMonthCell {
  functionId: string
  functionName: string
  name: string
  memberIds: string[]
  isMe: boolean
  isComplete: boolean
  /** Opens the choice of who serves. Missing for people who cannot edit. */
  onSelect?: () => void
}

export interface RosterMonthRow {
  key: string
  date: Date
  service: string
  open: number
  cells: RosterMonthCell[]
}

// From here on the columns are narrow enough for a laptop to show them all.
const DENSE_FROM = 10

interface RosterMonthTableProps {
  rows: RosterMonthRow[]
  describeMember: (memberId: string) => string
}

/** The whole month for wide screens: a row for each service and a column for each function. */
export function RosterMonthTable({ rows, describeMember }: RosterMonthTableProps) {
  const [pointed, setPointed] = useState<{ memberId: string; name: string } | null>(null)
  const dense = rows[0].cells.length >= DENSE_FROM

  return (
    <>
      <p className="mb-3 min-h-6 text-center text-muted-foreground">
        {pointed ? (
          <>
            <span className="font-semibold text-foreground">{pointed.name}</span>: {describeMember(pointed.memberId)}
          </>
        ) : (
          "Passe o mouse em um nome para ver todos os dias dessa pessoa no mês."
        )}
      </p>
      <div className="max-h-[calc(100dvh-16rem)] min-h-80 overflow-auto rounded-lg bg-card" onPointerLeave={() => setPointed(null)}>
        {/* Borders of collapsed cells do not follow sticky ones. */}
        <table
          className={cn("w-full table-fixed border-separate border-spacing-0 hyphens-auto", dense ? "text-xs" : "text-[13px]")}
          style={{ minWidth: 140 + rows[0].cells.length * 84 }}
        >
          <thead>
            <tr>
              <th scope="col" className="sticky top-0 left-0 z-20 w-35 border-b border-border bg-card px-3 py-2 text-left">
                Culto
              </th>
              {rows[0].cells.map((cell) => (
                <th
                  key={cell.functionId}
                  scope="col"
                  className="sticky top-0 z-10 border-b border-border bg-card px-1.5 py-2 text-left leading-tight font-semibold wrap-break-word text-muted-foreground"
                >
                  {cell.functionName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const startsWeek = index > 0 && !isSameWeek(row.date, rows[index - 1].date)
              const border = cn(index > 0 && "border-t border-border", startsWeek && "border-t-2 border-t-input")
              return (
                <tr key={row.key}>
                  <th scope="row" className={cn("sticky left-0 z-10 bg-card px-3 py-0.5 text-left align-middle leading-tight", border)}>
                    <span className="flex items-baseline justify-between gap-1">
                      <span className="text-[15px] first-letter:uppercase">{format(row.date, "EEEEEE d", { locale: ptBR })}</span>
                      {row.open > 0 && (
                        <span className="text-xs text-warning">{row.open === 1 ? "1 vaga" : `${row.open} vagas`}</span>
                      )}
                    </span>
                    <span className="block truncate font-normal text-muted-foreground">{row.service}</span>
                  </th>
                  {row.cells.map((cell) => {
                    const highlighted = !!pointed && cell.memberIds.includes(pointed.memberId)
                    const point = () => setPointed(cell.memberIds[0] ? { memberId: cell.memberIds[0], name: cell.name } : null)
                    const Element = cell.onSelect ? "button" : "div"
                    return (
                      <td key={cell.functionId} className={cn("h-px px-0.5 py-px", border)} onPointerEnter={point}>
                        <Element
                          {...(cell.onSelect && {
                            type: "button" as const,
                            onClick: cell.onSelect,
                            onFocus: point,
                            "aria-label": `${cell.functionName}, ${format(row.date, "EEEE d", { locale: ptBR })}, ${row.service}: ${cell.name || "escolher"}`,
                          })}
                          className={cn(
                            "flex h-full min-h-9 w-full items-center rounded-md px-1 py-0.5 text-left leading-tight font-medium wrap-break-word",
                            cell.onSelect && "hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                            cell.isMe && "bg-primary/15",
                            !cell.isComplete && "text-warning",
                            highlighted && "bg-primary text-primary-foreground hover:bg-primary"
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            {cell.name || (cell.onSelect ? <Plus className="size-4" /> : <span className="text-muted-foreground">Vaga</span>)}
                          </span>
                        </Element>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
