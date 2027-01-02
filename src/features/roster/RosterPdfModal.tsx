"use client"

import { Download, Share2 } from "lucide-react"
import { MonthNav } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { createRosterPdf, type RosterPdfCard } from "./rosterPdf"

interface RosterPdfModalProps {
  visible: boolean
  department: string
  month: Date
  onPrev: () => void
  onNext: () => void
  loading: boolean
  cards: RosterPdfCard[]
  /** Spots nobody was chosen for. They are left out of the PDF. */
  open: number
  onClose: () => void
}

const canShareFiles = () =>
  !!navigator.canShare?.({ files: [new File([""], "escala.pdf", { type: "application/pdf" })] })

export function RosterPdfModal({ visible, department, month, onPrev, onNext, loading, cards, open, onClose }: RosterPdfModalProps) {
  const filled = cards.filter((card) => card.people.length > 0)
  const canShare = canShareFiles()
  const disabled = loading || filled.length === 0

  const download = () => {
    const file = createRosterPdf(department, month, filled)
    const url = URL.createObjectURL(file)
    const link = document.createElement("a")
    link.href = url
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const share = async () => {
    try {
      await navigator.share({ files: [createRosterPdf(department, month, filled)] })
    } catch (error) {
      // Closing the share sheet is not a failure.
      if (!(error instanceof Error && error.name === "AbortError")) window.alert("Não foi possível enviar. Tente baixar o PDF.")
    }
  }

  return (
    <Dialog open={visible} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Escala em PDF</DialogTitle>
        <MonthNav month={month} onPrev={onPrev} onNext={onNext} />
        <p aria-live="polite" className="min-h-10 text-center text-sm text-muted-foreground">
          {loading
            ? "Carregando a escala..."
            : filled.length === 0
              ? "Ninguém foi escalado neste mês."
              : `${filled.length === 1 ? "1 culto com escala." : `${filled.length} cultos com escala.`}${
                  open === 0 ? "" : open === 1 ? " Falta preencher 1 vaga, que não aparece no PDF." : ` Falta preencher ${open} vagas, que não aparecem no PDF.`
                }`}
        </p>
        {canShare && (
          <Button size="lg" disabled={disabled} onClick={share}>
            <Share2 /> Compartilhar
          </Button>
        )}
        <Button size="lg" variant={canShare ? "secondary" : "default"} disabled={disabled} onClick={download}>
          <Download /> Baixar PDF
        </Button>
      </DialogContent>
    </Dialog>
  )
}
