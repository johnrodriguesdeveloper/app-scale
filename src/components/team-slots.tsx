import { ChevronRight, MessageCircle, Plus, User } from "lucide-react"
import { MemberAvatar } from "@/components/MemberAvatar"
import { List, pressableRowClass, rowClass } from "@/components/page"
import { cn } from "@/lib/utils"

// Above this, one person per line no longer fits the screen.
const LIST_LIMIT = 8

export interface TeamSlot {
  id: string
  role: string
  /** Empty while nobody is scheduled. */
  name: string
  isMe?: boolean
  /** Filled at only some of the services it stands for. */
  incomplete?: boolean
  onSelect?: () => void
  action?: "choose" | "whatsapp"
}

/** The people serving together: a list for small teams, two columns for large ones. */
export function TeamSlots({ slots, compact = slots.length > LIST_LIMIT }: { slots: TeamSlot[]; compact?: boolean }) {
  const content = slots.map(({ id, role, name, isMe, incomplete, onSelect, action }) => {
    const open = !name
    const shown = isMe && !incomplete ? "Você" : name || (action === "choose" ? "Escolher" : "Vaga aberta")
    const label = action === "whatsapp" ? `Chamar ${name}, ${role}, no WhatsApp` : undefined
    const Element = onSelect ? "button" : "div"
    const press = onSelect && { type: "button" as const, onClick: onSelect, "aria-label": label }

    if (compact) {
      return (
        <Element
          key={id}
          {...press}
          className={cn(
            "flex min-h-15 items-center gap-2 rounded-2xl border border-transparent bg-card px-3 py-2 text-left",
            onSelect && "transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            isMe && "border-link bg-primary/15",
            (open || incomplete) && "border-dashed border-warning bg-warning-soft text-warning"
          )}
        >
          <span className="min-w-0 flex-1 wrap-anywhere">
            <span className={cn("block text-[13px]", !open && !incomplete && "text-muted-foreground")}>{role}</span>
            <span className="block text-[15px] leading-tight font-semibold">{shown}</span>
          </span>
          {action === "whatsapp" && <MessageCircle className="size-4 shrink-0 text-success" />}
        </Element>
      )
    }

    return (
      <Element key={id} {...press} className={onSelect ? pressableRowClass : rowClass}>
        {open ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
            {action === "choose" ? <Plus className="size-5" /> : <User className="size-5" />}
          </span>
        ) : (
          <MemberAvatar name={name} />
        )}
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span className={cn("block text-base font-semibold", (open || incomplete) && "text-warning")}>{shown}</span>
          <span className="block text-sm text-muted-foreground">{role}</span>
        </span>
        {action === "whatsapp" && <MessageCircle className="size-5 shrink-0 text-success" />}
        {action === "choose" && <ChevronRight className="size-5 shrink-0 text-muted-foreground" />}
      </Element>
    )
  })

  return compact ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{content}</div> : <List>{content}</List>
}
