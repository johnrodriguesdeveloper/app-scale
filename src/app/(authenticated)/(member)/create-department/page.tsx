"use client"

import { Info, Loader2, Save } from "lucide-react"
import { Page } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCreateDepartment } from "@/features/departments/useCreateDepartment"
import { FeedbackModal } from "@/components/FeedbackModal"

export default function CreateDepartmentPage() {
  const {
    name,
    setName,
    priority,
    setPriority,
    deadlineDay,
    setDeadlineDay,
    loading,
    modalConfig,
    handleSave,
    handleCloseModal,
  } = useCreateDepartment()

  return (
    <Page title="Novo departamento" back="/departments">
      <form
        className="flex flex-col gap-4 rounded-lg bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault()
          handleSave()
        }}
      >
        <div>
          <Label className="mb-2">Nome do departamento</Label>
          <Input
            placeholder="Ex: Louvor, Diáconos..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={loading}
          />
        </div>

        <div>
          <Label className="mb-2">Prioridade</Label>
          <Input
            placeholder="Ex: 1, 2, 3..."
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            inputMode="numeric"
            disabled={loading}
          />
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/10 p-3">
            <Info className="mt-0.5 size-4 shrink-0 text-link" />
            <p className="flex-1 text-xs text-link">
              A prioridade define a ordem. Número 1 é a maior prioridade.
            </p>
          </div>
        </div>

        <div>
          <Label className="mb-2">Dia limite para a disponibilidade</Label>
          <Input
            placeholder="Ex: 15 (dia do mês)"
            value={deadlineDay}
            onChange={(e) => setDeadlineDay(e.target.value)}
            inputMode="numeric"
            disabled={loading}
          />
          <p className="ml-1 mt-2 text-xs text-muted-foreground">
            Dia do mês (1-31) que encerra o prazo de disponibilidade.
          </p>
        </div>

        <Button type="submit" size="lg" disabled={loading}>
          {loading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <>
              <Save className="size-5" />
              Criar departamento
            </>
          )}
        </Button>
      </form>

      <FeedbackModal
        visible={modalConfig.visible}
        type={modalConfig.type}
        title={modalConfig.title}
        message={modalConfig.message}
        onClose={handleCloseModal}
      />
    </Page>
  )
}
