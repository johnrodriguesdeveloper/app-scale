"use client"

import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Loading } from "@/components/loading"
import { QueryError } from "@/components/query-error"
import { TeamSlots } from "@/components/team-slots"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useScaleTeam } from "./useMyScales"
import type { ScaleGroup } from "@/types/my-scales"

function openWhatsApp(phone: string, name: string) {
  const message = `Olá ${name}, vi que estamos escalados juntos!`
  window.open(`https://wa.me/55${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`, "_blank")
}

interface TeamDialogProps {
  /** Keeps its last value while the dialog closes, so the content does not vanish first. */
  scale: ScaleGroup | null
  open: boolean
  onClose: () => void
}

export function TeamDialog({ scale, open, onClose }: TeamDialogProps) {
  const { data: team, isError, refetch } = useScaleTeam(scale)
  if (!scale) return null

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <div>
          <DialogTitle className="first-letter:uppercase">
            {format(parseISO(scale.schedule_date), "EEEE, d 'de' MMMM", { locale: ptBR })}
          </DialogTitle>
          <DialogDescription className="mt-1">
            {[scale.services, scale.departments?.name].filter(Boolean).join(", ")}
          </DialogDescription>
        </div>
        {isError ? (
          <QueryError retry={() => void refetch()} />
        ) : !team ? (
          <Loading />
        ) : (
          <TeamSlots
            slots={team.map((member) => ({
              id: member.id,
              role: member.function_name,
              name: member.member_name,
              isMe: member.is_me,
              ...(member.member_phone &&
                !member.is_me && {
                  action: "whatsapp" as const,
                  onSelect: () => openWhatsApp(member.member_phone!, member.member_name),
                }),
            }))}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
