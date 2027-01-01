"use client"

import { useState } from "react"
import { CalendarDays, Edit2, Loader2, Plus, Trash2 } from "lucide-react"
import { Page } from "@/components/page"
import { useSchedule } from "@/features/settings/useSchedule"
import { ConfirmModal, ScheduleFormModal } from "@/components/on-demand-modals"
import type { ServiceDay } from "@/types/schedule"

const weekDaysLabel = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

export default function SchedulePage() {
  const { serviceDays, loading, saveServiceDay, deleteServiceDay } = useSchedule()

  const [showFormModal, setShowFormModal] = useState(false)
  const [editingDay, setEditingDay] = useState<ServiceDay | null>(null)

  const [confirmModalVisible, setConfirmModalVisible] = useState(false)
  const [confirmConfig, setConfirmConfig] = useState({
    title: "",
    message: "",
    targetId: "",
    loading: false,
  })

  const handleOpenAdd = () => {
    setEditingDay(null)
    setShowFormModal(true)
  }

  const handleOpenEdit = (day: ServiceDay) => {
    setEditingDay(day)
    setShowFormModal(true)
  }

  const confirmDelete = (day: ServiceDay) => {
    setConfirmConfig({
      title: "Excluir Evento",
      message: `Tem certeza que deseja excluir "${day.name}" da agenda?`,
      targetId: day.id,
      loading: false,
    })
    setConfirmModalVisible(true)
  }

  const executeDelete = async () => {
    setConfirmConfig((prev) => ({ ...prev, loading: true }))
    try {
      await deleteServiceDay(confirmConfig.targetId)
      setConfirmModalVisible(false)
    } finally {
      setConfirmConfig((prev) => ({ ...prev, loading: false }))
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-8 animate-spin text-link" />
      </div>
    )
  }

  return (
    <Page title="Agenda da Igreja" back="/profile">
      <div>
        {serviceDays.length > 0 ? (
          <div className="flex flex-col gap-3">
            {serviceDays.map((item) => (
              <div key={item.id} className="rounded-3xl bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="mb-2 flex items-center">
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-link">
                        {weekDaysLabel[item.day_of_week] || "Inválido"}
                      </span>
                    </div>
                    <p className="text-lg font-semibold">{item.name}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenEdit(item)}
                      className="rounded-lg bg-primary/10 p-2"
                    >
                      <Edit2 className="size-4 text-link" />
                    </button>
                    <button
                      onClick={() => confirmDelete(item)}
                      className="rounded-lg bg-destructive/10 p-2"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <CalendarDays className="size-12 text-muted-foreground" />
            <p className="mt-4 text-lg font-semibold text-muted-foreground">Agenda vazia</p>
            <p className="mt-2 px-6 text-sm text-muted-foreground">
              Toque no botão flutuante para adicionar seus cultos e eventos semanais.
            </p>
          </div>
        )}
      </div>

      <button
        onClick={handleOpenAdd}
        className="fixed right-5 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
      >
        <Plus className="size-6" />
      </button>

      <ScheduleFormModal
        visible={showFormModal}
        editingDay={editingDay}
        onClose={() => setShowFormModal(false)}
        onSave={saveServiceDay}
      />

      <ConfirmModal
        visible={confirmModalVisible}
        title={confirmConfig.title}
        message={confirmConfig.message}
        isDestructive
        loading={confirmConfig.loading}
        onConfirm={executeDelete}
        onCancel={() => setConfirmModalVisible(false)}
      />
    </Page>
  )
}
