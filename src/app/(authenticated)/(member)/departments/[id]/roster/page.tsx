"use client"

import { use, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { format, isSameMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { FileText } from "lucide-react"
import { Loading } from "@/components/loading"
import { MemberAvatar } from "@/components/MemberAvatar"
import { RosterPdfModal } from "@/components/on-demand-modals"
import { List, MonthNav, pillClass, pillRowClass, pressableRowClass, RowContent } from "@/components/page"
import { TeamSlots } from "@/components/team-slots"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { useDepartmentDetails } from "@/features/departments/useDepartmentDetails"
import { RosterMonthTable } from "@/features/roster/RosterMonthTable"
import { useDepartmentRosterGrid } from "@/features/roster/useDepartmentRosterGrid"
import { normalizeSearch } from "@/lib/search"
import { shortServiceName } from "@/lib/service-name"
import { cn } from "@/lib/utils"
import type { DepartmentFunction } from "@/types/department"
import type { GridColumn } from "@/types/department-roster"

// From here on the side panel gets a search field.
const SEARCH_FROM = 9

// Wide enough to show the whole month at once. Matches the lg breakpoint.
const WIDE_SCREEN = "(min-width: 64rem)"
const subscribeToWidth = (onChange: () => void) => {
  const query = window.matchMedia(WIDE_SCREEN)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

const columnKey = (column: GridColumn) => `${column.dateStr} ${column.service.id}`

export default function DepartmentRosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: departmentId } = use(params)
  const {
    currentMonth,
    loading,
    gridColumns,
    functions,
    canEdit,
    showMemberSelect,
    setShowMemberSelect,
    selectedCell,
    setSelectedCell,
    isSelectedCellFilled,
    doubleShiftHours,
    getDoubleShiftHours,
    saving,
    prevMonth,
    nextMonth,
    getCell,
    getScheduledDates,
    getFilteredMembers,
    handleAddMember,
    handleRemoveDirectly,
  } = useDepartmentRosterGrid(departmentId)

  const { department } = useDepartmentDetails(departmentId)
  const isWide = useSyncExternalStore(subscribeToWidth, () => window.matchMedia(WIDE_SCREEN).matches, () => false)
  const [showPdf, setShowPdf] = useState(false)

  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [onlyOpen, setOnlyOpen] = useState(false)
  const [search, setSearch] = useState("")
  const selectedButton = useRef<HTMLButtonElement>(null)

  const today = format(new Date(), "yyyy-MM-dd")
  // Opens on the next service. Other months open on their first one.
  const column =
    gridColumns.find((col) => columnKey(col) === selectedKey) ??
    (isSameMonth(currentMonth, new Date()) ? gridColumns.find((col) => col.dateStr >= today) : undefined) ??
    gridColumns[0]
  const currentKey = column && columnKey(column)

  useEffect(() => {
    selectedButton.current?.scrollIntoView({ inline: "center", block: "nearest" })
  }, [currentKey])

  const countOpen = (col: GridColumn) =>
    functions.filter((func) => !getCell(func.id, col.dateStr, col.service.id).isComplete).length
  const open = column ? countOpen(column) : 0
  const filled = functions.length - open
  const compact = functions.length > 8

  const getServiceLabel = (col: GridColumn) =>
    getDoubleShiftHours(col.service.id).join(" e ") || shortServiceName(col.service.name)

  const choose = (func: DepartmentFunction, col: GridColumn) => {
    setSelectedCell({ functionId: func.id, functionName: func.name, serviceId: col.service.id, date: col.date })
    setSearch("")
    setShowMemberSelect(true)
  }

  const slots = column
    ? functions.map((func) => {
        const cell = getCell(func.id, column.dateStr, column.service.id)
        return {
          id: func.id,
          role: func.name,
          name: cell.name,
          isMe: cell.isMe,
          incomplete: !!cell.name && !cell.isComplete,
          ...(canEdit && {
            action: "choose" as const,
            onSelect: () => choose(func, column),
          }),
        }
      })
    : []

  // The same cells as on the screen, for every service of the month.
  const pdfCards = gridColumns.map((col) => ({
    date: col.date,
    serviceId: col.service.id,
    service: getServiceLabel(col),
    people: functions.flatMap((func) => {
      const { name } = getCell(func.id, col.dateStr, col.service.id)
      return name ? { role: func.name, name } : []
    }),
  }))

  const monthName = format(currentMonth, "MMMM", { locale: ptBR })
  const describeMember = (memberId: string) => {
    const dates = getScheduledDates(memberId)
    if (dates.length === 0) return `Ainda sem escala em ${monthName}`
    const days = [...new Set(dates)].map((date) => String(Number(date.slice(8))))
    const last = days.pop()
    return `${dates.length === 1 ? "1 culto" : `${dates.length} cultos`} em ${monthName}, ${
      days.length ? `dias ${days.join(", ")} e ${last}` : `dia ${last}`
    }`
  }

  const available = getFilteredMembers()
    .map((member) => ({ ...member, name: member.profiles?.full_name || "Sem nome", times: getScheduledDates(member.id).length }))
    .sort((a, b) => a.times - b.times || a.name.localeCompare(b.name))
  const shownMembers = available.filter((member) => normalizeSearch(member.name).includes(normalizeSearch(search)))

  return (
    <>
      <div className="lg:mx-auto lg:max-w-sm">
        <MonthNav month={currentMonth} onPrev={prevMonth} onNext={nextMonth} />
      </div>

      {loading ? (
        <Loading />
      ) : !column ? (
        <p className="py-10 text-center text-muted-foreground">Nenhum culto neste mês.</p>
      ) : functions.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Este departamento ainda não tem funções para escalar.</p>
      ) : isWide ? (
        <RosterMonthTable
          describeMember={describeMember}
          rows={gridColumns.map((col) => ({
            key: columnKey(col),
            date: col.date,
            service: getServiceLabel(col),
            open: countOpen(col),
            cells: functions.map((func) => ({
              functionId: func.id,
              functionName: func.name,
              ...getCell(func.id, col.dateStr, col.service.id),
              onSelect: canEdit ? () => choose(func, col) : undefined,
            })),
          }))}
        />
      ) : (
        <>
          <div className={cn(pillRowClass, "mt-3")}>
            {gridColumns.map((col) => {
              const key = columnKey(col)
              const spots = countOpen(col)
              const selected = key === currentKey
              return (
                <button
                  key={key}
                  ref={selected ? selectedButton : undefined}
                  aria-pressed={selected}
                  onClick={() => setSelectedKey(key)}
                  className={cn(
                    "min-w-26 shrink-0 rounded-lg px-3.5 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    selected ? "bg-foreground text-background" : "bg-card hover:bg-muted"
                  )}
                >
                  <span className="block text-[15px] font-bold first-letter:uppercase">
                    {format(col.date, "EEEEEE d", { locale: ptBR })}
                  </span>
                  <span className="block text-[13px] whitespace-nowrap">{shortServiceName(col.service.name)}</span>
                  <span className={cn("block text-[13px] font-semibold", spots > 0 && !selected && "text-warning")}>
                    {spots === 0 ? "Completa" : spots === 1 ? "1 vaga" : `${spots} vagas`}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex min-h-11 items-center justify-between">
            <p className="font-bold">{open ? `${filled} de ${functions.length} preenchidas` : "Escala completa"}</p>
            {compact && open > 0 && filled > 0 && (
              <button aria-pressed={onlyOpen} className={pillClass(onlyOpen)} onClick={() => setOnlyOpen(!onlyOpen)}>
                Só vagas
              </button>
            )}
          </div>
          <div aria-hidden className="mt-2 mb-4 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(filled / functions.length) * 100}%` }} />
          </div>

          <TeamSlots
            compact={compact}
            slots={compact && onlyOpen && open > 0 ? slots.filter((slot) => !slot.name || slot.incomplete) : slots}
          />
        </>
      )}

      {canEdit && functions.length > 0 && (
        <>
          <Button variant="secondary" size="lg" className="mt-5 w-full lg:mx-auto lg:flex lg:max-w-sm" onClick={() => setShowPdf(true)}>
            <FileText /> Escala em PDF
          </Button>
          <RosterPdfModal
            visible={showPdf}
            department={department?.name ?? ""}
            month={currentMonth}
            onPrev={prevMonth}
            onNext={nextMonth}
            loading={loading}
            cards={pdfCards}
            open={gridColumns.reduce((sum, col) => sum + countOpen(col), 0)}
            onClose={() => setShowPdf(false)}
          />
        </>
      )}

      <Sheet open={showMemberSelect} onOpenChange={setShowMemberSelect}>
        <SheetContent className="gap-0 overflow-hidden rounded-l-xl border-border data-[side=right]:w-[92vw] data-[side=right]:sm:max-w-md">
          <div className="flex flex-col gap-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-3">
            <SheetTitle className="flex min-h-8 items-center pr-12 text-xl leading-tight font-bold">{selectedCell?.functionName}</SheetTitle>
            <SheetDescription className="first-letter:uppercase">
              {selectedCell && format(selectedCell.date, "EEEE, d 'de' MMMM", { locale: ptBR })}. Quem pode, começando por
              quem serviu menos.
            </SheetDescription>
            {doubleShiftHours.length > 1 && (
              <p className="text-sm font-medium text-link">
                Vale para os cultos das {doubleShiftHours.join(" e das ")}. Só aparece quem pode nos dois.
              </p>
            )}
            {available.length >= SEARCH_FROM && (
              <Input
                aria-label="Buscar por nome"
                placeholder={`Buscar entre ${available.length} pessoas`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {shownMembers.length === 0 ? (
              <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">
                {available.length ? "Ninguém disponível com esse nome."
                  : isSelectedCellFilled
                    ? "Ninguém mais disponível para esta função."
                    : "Ninguém disponível para esta função."}
              </p>
            ) : (
              <List>
                {shownMembers.map((member) => (
                  <button
                    key={member.id}
                    onClick={() => handleAddMember(member.id)}
                    disabled={saving}
                    className={cn(pressableRowClass, "min-h-14 py-1.5 disabled:opacity-50")}
                  >
                    <MemberAvatar avatarUrl={member.profiles?.avatar_url} name={member.name} />
                    <RowContent
                      title={member.name}
                      detail={describeMember(member.id)}
                    />
                  </button>
                ))}
              </List>
            )}
          </div>

          {isSelectedCellFilled && (
            <div className="border-t border-border px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Button variant="destructive" size="lg" className="w-full" disabled={saving} onClick={() => handleRemoveDirectly()}>
                Tirar da escala
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
