"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { DepartmentFunction } from "@/types/department"

interface EditFunctionModalProps {
  visible: boolean
  func: DepartmentFunction | null
  onClose: () => void
  onSave: (functionId: string, form: FormData) => Promise<void>
  onDelete: (func: DepartmentFunction) => void
}

export function EditFunctionModal({ visible, func, onClose, onSave, onDelete }: EditFunctionModalProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent showCloseButton={!saving} aria-describedby={undefined}>
        <DialogTitle>Editar função</DialogTitle>
        <form
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault()
            if (saving || !func) return
            setSaving(true)
            setError("")
            try {
              await onSave(func.id, new FormData(event.currentTarget))
              onClose()
            } catch (error) {
              setError(error instanceof Error ? error.message : "Não foi possível salvar.")
            } finally {
              setSaving(false)
            }
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="function-name">Nome da função</Label>
            <Input id="function-name" name="name" required pattern=".*\S.*" defaultValue={func?.name} disabled={saving} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="function-description">Descrição (opcional)</Label>
            <Textarea id="function-description" name="description" defaultValue={func?.description ?? ""} disabled={saving} />
          </div>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <Button type="submit" size="lg" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          <Button type="button" size="lg" variant="destructive" disabled={saving} onClick={() => func && onDelete(func)}>
            Excluir função
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
