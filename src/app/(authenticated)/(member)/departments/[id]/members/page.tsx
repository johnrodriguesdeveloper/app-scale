"use client"

import { use, useState } from "react"
import { ChevronRight, Plus } from "lucide-react"
import { Loading } from "@/components/loading"
import { MemberAvatar } from "@/components/MemberAvatar"
import { AddMemberModal, ConfirmModal } from "@/components/on-demand-modals"
import { List, pillClass, pillRowClass, pressableRowClass, RowContent, Tag } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { JoinRequests } from "@/features/departments/JoinRequests"
import { MemberDialog } from "@/features/departments/MemberDialog"
import { useMemberList } from "@/features/departments/useMemberList"
import { normalizeSearch } from "@/lib/search"
import { cn } from "@/lib/utils"
import type { DepartmentMember } from "@/types/department"

// Larger teams get one filter per function.
const FILTER_FROM = 15

const functionsOf = (member: DepartmentMember) => member.member_functions?.map((mf) => mf.department_functions) ?? []

function summarize(names: string[]) {
  if (names.length === 0) return "Sem função"
  return names.length > 3 ? `${names.slice(0, 2).join(", ")} e mais ${names.length - 2}` : names.join(", ")
}

export default function MemberListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const {
    members,
    departmentLeaders,
    loading,
    canEdit,
    availableFunctions,
    addMember,
    addFunctionsToMember,
    removeMember,
    removeFunctionFromMember,
  } = useMemberList(id)

  const [search, setSearch] = useState("")
  const [functionId, setFunctionId] = useState<string | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showMember, setShowMember] = useState(false)

  const [showAddModal, setShowAddModal] = useState(false)
  const [modalMode, setModalMode] = useState<"add_member" | "add_function">("add_member")

  const [confirmation, setConfirmation] = useState({ title: "", message: "", onConfirm: async () => {} })
  const [showConfirm, setShowConfirm] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const requestConfirmation = (title: string, message: string, onConfirm: () => Promise<void>) => {
    setConfirmation({ title, message, onConfirm })
    setShowConfirm(true)
  }

  const runConfirmation = async () => {
    setConfirming(true)
    try {
      await confirmation.onConfirm()
      setShowConfirm(false)
    } finally {
      setConfirming(false)
    }
  }

  if (loading) return <Loading />

  const selected = members.find((member) => member.id === selectedId) ?? null
  const missingFunctions = availableFunctions.filter((f) => !selected || !functionsOf(selected).some((own) => own.id === f.id))
  const term = normalizeSearch(search)
  const shown = members.filter(
    (member) =>
      (!functionId || functionsOf(member).some((func) => func.id === functionId)) &&
      normalizeSearch([member.profiles?.full_name, ...functionsOf(member).map((func) => func.name)].join(" ")).includes(term)
  )

  return (
    <div>
      <JoinRequests departmentId={id} functions={availableFunctions} />

      <div className="flex gap-2">
        <Input
          aria-label="Buscar por nome ou função"
          placeholder="Nome ou função"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {canEdit && (
          <Button
            size="lg"
            onClick={() => {
              setModalMode("add_member")
              setShowAddModal(true)
            }}
          >
            <Plus /> Incluir
          </Button>
        )}
      </div>

      {members.length >= FILTER_FROM && availableFunctions.length > 1 && (
        <div className={cn(pillRowClass, "mt-2")}>
          {availableFunctions.map((func) => (
            <button
              key={func.id}
              aria-pressed={functionId === func.id}
              className={pillClass(functionId === func.id)}
              onClick={() => setFunctionId(functionId === func.id ? null : func.id)}
            >
              {func.name}
            </button>
          ))}
        </div>
      )}

      <p aria-live="polite" className="mt-4 mb-2 text-sm text-muted-foreground">
        {shown.length === 1 ? "1 pessoa" : `${shown.length} pessoas`}
      </p>
      {shown.length > 0 ? (
        <List>
          {shown.map((member) => (
            <button
              key={member.id}
              className={pressableRowClass}
              onClick={() => {
                setSelectedId(member.id)
                setShowMember(true)
              }}
            >
              <MemberAvatar avatarUrl={member.profiles?.avatar_url} name={member.profiles?.full_name} />
              <RowContent
                title={member.profiles?.full_name || "Sem nome"}
                detail={summarize(functionsOf(member).map((func) => func.name))}
              />
              {departmentLeaders.includes(member.user_id) && <Tag tone="link">Líder</Tag>}
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </List>
      ) : (
        <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">
          {members.length ? "Ninguém com esse nome ou função." : "Nenhum membro."}
        </p>
      )}

      <MemberDialog
        member={selected}
        open={showMember && !!selected}
        isLeader={!!selected && departmentLeaders.includes(selected.user_id)}
        canEdit={canEdit}
        canAddFunction={missingFunctions.length > 0}
        reportHref={`/departments/${id}/report?member=${selected?.id}`}
        onClose={() => setShowMember(false)}
        onAddFunction={() => {
          setShowMember(false)
          setModalMode("add_function")
          setShowAddModal(true)
        }}
        onRemoveFunction={(funcId) => {
          const memberId = selected!.id
          setShowMember(false)
          requestConfirmation("Remover função", "Remover esta função do membro?", () => removeFunctionFromMember(memberId, funcId))
        }}
        onRemove={() => {
          const memberId = selected!.id
          setShowMember(false)
          requestConfirmation(
            "Remover do departamento",
            `Remover ${selected!.profiles.full_name}? Todas as escalas dessa pessoa neste departamento serão apagadas.`,
            () => removeMember(memberId)
          )
        }}
      />

      <AddMemberModal
        visible={showAddModal}
        mode={modalMode}
        departmentId={id}
        availableFunctions={modalMode === "add_function" ? missingFunctions : availableFunctions}
        onClose={() => setShowAddModal(false)}
        onSaveMember={addMember}
        onSaveFunctions={(functions) => addFunctionsToMember(selectedId!, functions)}
      />

      <ConfirmModal
        visible={showConfirm}
        title={confirmation.title}
        message={confirmation.message}
        confirmLabel="Remover"
        isDestructive
        loading={confirming}
        onConfirm={runConfirmation}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  )
}
