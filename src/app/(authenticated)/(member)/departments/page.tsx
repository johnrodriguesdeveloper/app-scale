"use client"

import { useState } from "react"
import { Plus, Users } from "lucide-react"
import { Loading } from "@/components/loading"
import { MemberLink as Link } from "@/components/nav/member-link"
import { MoreMenu } from "@/components/more-menu"
import { ConfirmModal } from "@/components/on-demand-modals"
import { LinkRow, List, Page, Tag } from "@/components/page"
import { Button } from "@/components/ui/button"
import { useDepartments } from "@/features/departments/useDepartments"

export default function DepartmentsPage() {
  const { departments, loading, isAdmin, isMaster, isLeader, getHref, setSelected, deleteDepartment } = useDepartments()
  const [removing, setRemoving] = useState({ visible: false, id: "", name: "" })
  const [deleting, setDeleting] = useState(false)

  const executeDelete = async () => {
    setDeleting(true)
    try {
      await deleteDepartment(removing.id)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Erro ao excluir.")
    } finally {
      setRemoving((current) => ({ ...current, visible: false }))
      setDeleting(false)
    }
  }

  return (
    <Page
      title="Equipes"
      subtitle={loading || isAdmin ? undefined : `Você participa de ${departments.length}`}
      action={
        isMaster && (
          <Button asChild>
            <Link href="/create-department"><Plus /> Nova</Link>
          </Button>
        )
      }
    >
      {loading ? (
        <Loading />
      ) : departments.length === 0 ? (
        <p className="rounded-3xl bg-card p-6 text-center text-muted-foreground">
          {isAdmin ? "Nenhuma equipe encontrada." : "Você não participa de nenhuma equipe."}
        </p>
      ) : (
        <List>
          {departments.map((dept) => (
            <div key={dept.id} className="flex items-center">
              <LinkRow
                href={getHref(dept.id)}
                onPointerEnter={() => setSelected(dept.id)}
                onFocus={() => setSelected(dept.id)}
                icon={Users}
                title={dept.name}
                detail={dept.description}
              >
                {isLeader[dept.id] && <Tag tone="link">Líder</Tag>}
              </LinkRow>
              {isMaster && (
                <MoreMenu
                  label={`Opções de ${dept.name}`}
                  onDelete={() => setRemoving({ visible: true, id: dept.id, name: dept.name })}
                />
              )}
            </div>
          ))}
        </List>
      )}

      <ConfirmModal
        visible={removing.visible}
        title="Excluir equipe"
        message={`Excluir '${removing.name}'? Isso apaga os membros e as escalas dela.`}
        isDestructive
        loading={deleting}
        onConfirm={executeDelete}
        onCancel={() => setRemoving((current) => ({ ...current, visible: false }))}
      />
    </Page>
  )
}
