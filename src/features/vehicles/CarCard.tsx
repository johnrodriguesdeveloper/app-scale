"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Car, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cleanPlate, savePlate } from "./plate"

// Shown on the home page until the person answers. Later changes happen in the profile.
export function CarCard({ answered }: { answered: boolean }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [step, setStep] = useState<"ask" | "plate" | "done">("ask")
  const [plate, setPlate] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const save = async (value: string) => {
    setSaving(true)
    setError("")
    try {
      await savePlate(value)
      void queryClient.invalidateQueries({ queryKey: ["profile"] })
      setStep("done")
      // Otherwise going back to the home page would ask again.
      router.refresh()
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar.")
    } finally {
      setSaving(false)
    }
  }

  if (answered && step !== "done") return null

  return (
    <section className="rounded-3xl border border-primary/30 bg-primary/10 p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <Car className="size-6 shrink-0 text-primary" />
        <h2 className="text-lg font-bold">{step === "done" ? "Obrigado!" : "Você tem carro?"}</h2>
      </div>

      {step === "done" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Resposta salva. Se trocar de carro, mude em Meu Perfil.
        </p>
      )}

      {step === "ask" && (
        <div className="mt-4 flex gap-2">
          <Button size="lg" className="flex-1" disabled={saving} onClick={() => setStep("plate")}>
            Sim
          </Button>
          <Button size="lg" variant="outline" className="flex-1" disabled={saving} onClick={() => save("")}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : "Não"}
          </Button>
        </div>
      )}

      {step === "plate" && (
        <form
          className="mt-2"
          onSubmit={(event) => {
            event.preventDefault()
            save(plate)
          }}
        >
          <label htmlFor="car-plate" className="text-sm text-muted-foreground">
            Coloque a placa para ajudar o Diaconato a encontrar você se precisar falar sobre o carro.
          </label>
          <Input
            id="car-plate"
            autoFocus
            required
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="ABC1D23"
            className="mt-3 h-12 bg-background text-center text-lg font-bold tracking-widest"
            value={plate}
            onChange={(event) => setPlate(cleanPlate(event.target.value))}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Só a coordenação e os líderes do Diaconato e a administração podem consultar. Eles veem seu nome, a placa e o WhatsApp.
          </p>
          <div className="mt-3 flex gap-2">
            <Button type="submit" size="lg" className="flex-1" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : "Salvar placa"}
            </Button>
            <Button type="button" size="lg" variant="outline" disabled={saving} onClick={() => setStep("ask")}>
              Voltar
            </Button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="mt-3 text-sm font-medium text-destructive">{error}</p>}
    </section>
  )
}
