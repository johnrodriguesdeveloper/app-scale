"use client"

import { use, useState } from "react"
import { Pencil, Plus, Shield } from "lucide-react"
import { Loading } from "@/components/loading"
import { MoreMenu } from "@/components/more-menu"
import { ConfirmModal, EditFunctionModal, PromptModal } from "@/components/on-demand-modals"
import { LinkRow, List, pressableRowClass, rowClass, RowContent, SectionTitle } from "@/components/page"
import { Button } from "@/components/ui/button"
import { getDepartmentIcon } from "@/features/departments/departmentIcon"
import { useDepartmentDetails } from "@/features/departments/useDepartmentDetails"
import type { DepartmentFunction } from "@/types/department"

const NO_CONFIRMATION = { title: "", message: "", onConfirm: async () => {} }

export default function DepartmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const {
    department,
    subDepartments,
    functions,
    isAdmin,
    isMaster,
    isLeader,
    loading,
    deleteSubDepartment,
    deleteFunction,
    createFunction,
    editFunction,
    createSubDepartment,
  } = useDepartmentDetails(id)

  const [creating, setCreating] = useState<"function" | "department">("function")
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState("")
  const [saving, setSaving] = useState(false)

  const [editing, setEditing] = useState<DepartmentFunction | null>(null)
  const [showEdit, setShowEdit] = useState(false)

  const [confirmation, setConfirmation] = useState(NO_CONFIRMATION)
  const [showConfirm, setShowConfirm] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const openCreate = (kind: "function" | "department") => {
    setCreating(kind)
    setNewName("")
    setShowCreate(true)
  }

  const create = async () => {
    setSaving(true)
    try {
      await (creating === "function" ? createFunction(newName) : createSubDepartment(newName))
      setShowCreate(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Não foi possível criar.")
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (message: string, onConfirm: () => Promise<void>) => {
    setConfirmation({ title: "Excluir", message, onConfirm })
    setShowConfirm(true)
  }

  const runConfirmation = async () => {
    setConfirming(true)
    try {
      await confirmation.onConfirm()
      setShowConfirm(false)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Falha na ação.")
    } finally {
      setConfirming(false)
    }
  }

  if (loading) return <Loading />

  return (
    <div>
      {department?.description && <p className="text-muted-foreground">{department.description}</p>}

      {(subDepartments.length > 0 || isAdmin) && (
        <>
          <SectionTitle
            action={isAdmin && <Button size="sm" variant="secondary" onClick={() => openCreate("department")}><Plus /> Novo</Button>}
          >
            Departamentos dentro deste
          </SectionTitle>
          {subDepartments.length > 0 ? (
            <List>
              {subDepartments.map((child) => (
                <div key={child.id} className="flex items-center">
                  <LinkRow href={`/departments/${child.id}/roster`} icon={getDepartmentIcon(child.name)} title={child.name} detail={child.description} />
                  {isMaster && (
                    <MoreMenu
                      label={`Opções de ${child.name}`}
                      onDelete={() => confirmDelete(`Excluir '${child.name}'?`, () => deleteSubDepartment(child.id))}
                    />
                  )}
                </div>
              ))}
            </List>
          ) : (
            <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">Nenhum departamento dentro deste.</p>
          )}
        </>
      )}

      <SectionTitle
        action={isLeader && <Button size="sm" variant="secondary" onClick={() => openCreate("function")}><Plus /> Nova</Button>}
      >
        Funções
      </SectionTitle>
      {functions.length > 0 ? (
        <List>
          {functions.map((func) =>
            isLeader ? (
              <button
                key={func.id}
                aria-label={`Editar função ${func.name}`}
                className={pressableRowClass}
                onClick={() => {
                  setEditing(func)
                  setShowEdit(true)
                }}
              >
                <RowContent title={func.name} detail={func.description} />
                <Pencil className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ) : (
              <div key={func.id} className={rowClass}>
                <RowContent title={func.name} detail={func.description} />
              </div>
            )
          )}
        </List>
      ) : (
        <p className="rounded-lg bg-card p-6 text-center text-muted-foreground">Nenhuma função.</p>
      )}

      {isAdmin && (
        <>
          <SectionTitle>Administração</SectionTitle>
          <List>
            <LinkRow href={`/departments/${id}/leaders`} icon={Shield} tone="warning" title="Líderes" detail="Ver, incluir e remover" />
          </List>
        </>
      )}

      <ConfirmModal
        visible={showConfirm}
        title={confirmation.title}
        message={confirmation.message}
        isDestructive
        loading={confirming}
        onConfirm={runConfirmation}
        onCancel={() => setShowConfirm(false)}
      />

      <EditFunctionModal
        visible={showEdit}
        func={editing}
        onClose={() => setShowEdit(false)}
        onSave={editFunction}
        onDelete={(func) => {
          setShowEdit(false)
          confirmDelete(`Excluir '${func.name}'? Ela também sai dos membros que a têm.`, () => deleteFunction(func.id))
        }}
      />

      <PromptModal
        visible={showCreate}
        title={creating === "function" ? "Nova função" : "Novo departamento"}
        label="Nome"
        placeholder={creating === "function" ? "Ex: Guitarrista, Professor..." : "Ex: Infantil, Louvor..."}
        value={newName}
        onChangeText={setNewName}
        loading={saving}
        onConfirm={create}
        onCancel={() => setShowCreate(false)}
      />
    </div>
  )
}
