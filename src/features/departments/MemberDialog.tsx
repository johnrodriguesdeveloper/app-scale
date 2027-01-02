"use client"

import { useQuery } from "@tanstack/react-query"
import { CalendarClock, MessageCircle, Plus, UserMinus, X } from "lucide-react"
import { MemberAvatar } from "@/components/MemberAvatar"
import { MemberLink as Link } from "@/components/nav/member-link"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { fetchContacts } from "@/lib/contacts"
import type { DepartmentMember } from "@/types/department"

interface MemberDialogProps {
  /** Keeps its last value while the dialog closes, so the content does not vanish first. */
  member: DepartmentMember | null
  open: boolean
  isLeader: boolean
  canEdit: boolean
  canAddFunction: boolean
  reportHref: string
  onClose: () => void
  onAddFunction: () => void
  onRemoveFunction: (functionId: string) => void
  onRemove: () => void
}

export function MemberDialog({
  member,
  open,
  isLeader,
  canEdit,
  canAddFunction,
  reportHref,
  onClose,
  onAddFunction,
  onRemoveFunction,
  onRemove,
}: MemberDialogProps) {
  const { data: phone, isPending } = useQuery({
    queryKey: ["member-phone", member?.user_id],
    queryFn: async () => (await fetchContacts([member!.user_id])).get(member!.user_id)?.phone ?? null,
    enabled: open && !!member,
  })
  if (!member) return null

  const name = member.profiles.full_name || "Sem nome"
  const functions = member.member_functions?.map((mf) => mf.department_functions) ?? []

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <div className="flex items-center gap-3">
          <MemberAvatar avatarUrl={member.profiles.avatar_url} name={name} className="size-14" />
          <div className="min-w-0">
            <DialogTitle>{name}</DialogTitle>
            <DialogDescription className="mt-1">{isLeader ? "Líder" : "Membro"}</DialogDescription>
          </div>
        </div>

        <div>
          <p className="mb-2 font-semibold">Funções</p>
          <div className="flex flex-wrap gap-2">
            {functions.length === 0 && <p className="text-muted-foreground">Nenhuma função.</p>}
            {functions.map((func) =>
              canEdit ? (
                <Button
                  key={func.id}
                  size="sm"
                  variant="secondary"
                  aria-label={`Remover função ${func.name}`}
                  onClick={() => onRemoveFunction(func.id)}
                >
                  {func.name} <X className="text-muted-foreground" />
                </Button>
              ) : (
                <span key={func.id} className="rounded-md bg-muted px-3 py-1.5 font-semibold">{func.name}</span>
              )
            )}
            {canEdit && canAddFunction && (
              <Button size="sm" variant="ghost" className="text-link" onClick={onAddFunction}><Plus /> Incluir</Button>
            )}
          </div>
        </div>

        <div className="grid gap-2">
          {phone ? (
            <Button asChild size="lg">
              <a href={`https://wa.me/55${phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                <MessageCircle /> Chamar no WhatsApp
              </a>
            </Button>
          ) : (
            <p className="min-h-12 content-center text-muted-foreground">
              {isPending ? "Buscando telefone..." : "Sem telefone disponível."}
            </p>
          )}
          {canEdit && (
            <>
              <Button asChild size="lg" variant="secondary">
                <Link href={reportHref}><CalendarClock /> Disponibilidade e escalas</Link>
              </Button>
              <Button size="lg" variant="destructive" onClick={onRemove}><UserMinus /> Remover do departamento</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
