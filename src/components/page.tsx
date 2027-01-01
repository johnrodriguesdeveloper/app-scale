import type { LucideIcon } from "lucide-react"
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { MemberLink } from "@/components/nav/member-link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface PageProps {
  title: string
  subtitle?: React.ReactNode
  /** Where the back button goes. Pages in the main menu have none. */
  back?: string
  action?: React.ReactNode
  children: React.ReactNode
}

export function Page({ title, subtitle, back, action, children }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-10 md:pt-6">
      <header className="mb-5 flex items-center gap-3">
        {back && <BackLink href={back} />}
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-tight font-bold tracking-tight wrap-anywhere">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </div>
  )
}

/** On phones it sits in the top bar, where the main pages have the menu button. */
export function BackLink({ href }: { href: string }) {
  return (
    <Button
      asChild
      variant="ghost"
      size="icon-lg"
      className="rounded-full max-md:fixed max-md:top-[calc(0.5rem+env(safe-area-inset-top))] max-md:left-1 max-md:z-40 max-md:size-12"
    >
      <MemberLink href={href} aria-label="Voltar">
        <ArrowLeft className="size-6" />
      </MemberLink>
    </Button>
  )
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-7 mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{children}</h2>
      {action}
    </div>
  )
}

/** Rows in one rounded card, split by thin lines. */
export function List({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("divide-y divide-border overflow-hidden rounded-3xl bg-card", className)} {...props} />
}

export const rowClass = "flex min-h-15 w-full items-center gap-3 px-4 py-3 text-left"
export const pressableRowClass = cn(
  rowClass,
  "transition-colors hover:bg-muted/50 active:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
)

const tones = {
  link: "bg-primary/15 text-link",
  warning: "bg-warning-soft text-warning",
}

interface RowContentProps {
  icon?: LucideIcon
  tone?: keyof typeof tones
  title: React.ReactNode
  detail?: React.ReactNode
}

export function RowContent({ icon: Icon, tone = "link", title, detail }: RowContentProps) {
  return (
    <>
      {Icon && (
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", tones[tone])}>
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="block text-base font-semibold">{title}</span>
        {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
      </span>
    </>
  )
}

export function LinkRow({ href, onPointerEnter, onFocus, children, ...content }: RowContentProps & {
  href: string
  onPointerEnter?: () => void
  onFocus?: () => void
  children?: React.ReactNode
}) {
  return (
    <MemberLink href={href} className={pressableRowClass} onPointerEnter={onPointerEnter} onFocus={onFocus}>
      <RowContent {...content} />
      {children}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
    </MemberLink>
  )
}

const tags = {
  muted: "bg-muted text-muted-foreground",
  link: "bg-primary/15 text-link",
  success: "bg-success/15 text-success",
  warning: "bg-warning-soft text-warning",
  destructive: "bg-destructive/15 text-destructive",
}

export function Tag({ tone = "muted", children }: { tone?: keyof typeof tags; children: React.ReactNode }) {
  return <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold", tags[tone])}>{children}</span>
}

/** Rounded choices in a row that scrolls sideways when they do not fit. */
export const pillRowClass = "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:[scrollbar-width:thin]"
export const pillClass = (selected: boolean) =>
  cn(
    "flex min-h-11 shrink-0 items-center rounded-full px-4 text-[15px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
    selected ? "bg-foreground text-background" : "bg-card text-foreground hover:bg-muted"
  )

interface MonthNavProps {
  month: Date
  onPrev: () => void
  onNext: () => void
  hasPrev?: boolean
  hasNext?: boolean
}

export function MonthNav({ month, onPrev, onNext, hasPrev = true, hasNext = true }: MonthNavProps) {
  return (
    <div className="flex items-center justify-between">
      <Button variant="ghost" size="icon-lg" className="-ml-2.5 rounded-full" aria-label="Mês anterior" disabled={!hasPrev} onClick={onPrev}>
        <ChevronLeft className="size-6" />
      </Button>
      <p aria-live="polite" className="text-lg font-bold first-letter:uppercase">
        {format(month, "MMMM 'de' yyyy", { locale: ptBR })}
      </p>
      <Button variant="ghost" size="icon-lg" className="-mr-2.5 rounded-full" aria-label="Próximo mês" disabled={!hasNext} onClick={onNext}>
        <ChevronRight className="size-6" />
      </Button>
    </div>
  )
}
