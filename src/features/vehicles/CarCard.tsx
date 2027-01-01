"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { Car, Loader2, Phone } from "lucide-react"
import { IconInput } from "@/components/form/icon-input"
import { Button } from "@/components/ui/button"
import { formatPhone } from "@/lib/phone"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import { PlateFields } from "./PlateFields"
import { savePlates } from "./plate"

async function savePhone(phone: string) {
  if (phone.length < 14) throw new Error("Preencha o WhatsApp com DDD.")
  const supabase = createClient()
  const user = await getSessionUser(supabase)
  if (!user) throw new Error("Entre novamente para salvar.")
  const { error } = await supabase.from("profiles").update({ phone }).eq("user_id", user.id)
  if (error) throw new Error("Não foi possível salvar. Tente novamente.")
}

// Shown on the home page until the person answers, and while someone with a plate has no phone. Later changes happen in the profile.
export function CarCard({
  answered,
  savedPlates,
  needsPhone,
}: {
  answered: boolean
  savedPlates: string[]
  needsPhone: boolean
}) {
  const router = useRouter()
  const hasPlate = savedPlates.length > 0
  const queryClient = useQueryClient()
  const [step, setStep] = useState<"ask" | "plate" | "done">(hasPlate ? "plate" : "ask")
  const [plates, setPlates] = useState(hasPlate ? savedPlates : [""])
  const [phone, setPhone] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const save = async (value: string[]) => {
    setSaving(true)
    setError("")
    try {
      if (value.length && needsPhone) await savePhone(phone)
      await savePlates(value)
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
    <section className="rounded-3xl bg-card p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-link">
          <Car className="size-5" />
        </span>
        <h2 className="text-lg font-bold">
          {step === "done" ? "Obrigado!" : hasPlate && step === "plate" ? "Falta o seu WhatsApp" : "Você tem carro?"}
        </h2>
      </div>

      {step === "done" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Resposta salva. Se trocar de carro, mude no seu Perfil.
        </p>
      )}

      {step === "ask" && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            Queremos saber para chamar você mais rápido, caso seja preciso falar sobre o carro durante o culto.
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="lg" className="flex-1" disabled={saving} onClick={() => setStep("plate")}>
              Sim
            </Button>
            <Button size="lg" variant="secondary" className="flex-1" disabled={saving} onClick={() => save([])}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : "Não"}
            </Button>
          </div>
        </>
      )}

      {step === "plate" && (
        <form
          className="mt-2"
          onSubmit={(event) => {
            event.preventDefault()
            save(plates)
          }}
        >
          <label htmlFor="car-plate" className="text-sm text-muted-foreground">
            Coloque a placa para ajudar o Diaconato a encontrar você se precisar falar sobre o carro.
          </label>
          <div className="mt-3">
            <PlateFields id="car-plate" required autoFocus={!hasPlate} plates={plates} onChange={setPlates} />
          </div>
          {needsPhone && (
            <div className="mt-3">
              <label htmlFor="car-phone" className="mb-2 block text-sm text-muted-foreground">
                Seu WhatsApp, para o Diaconato chamar você
              </label>
              <IconInput
                id="car-phone"
                icon={Phone}
                type="tel"
                required
                autoComplete="tel-national"
                placeholder="(DD) 99999-9999"
                value={phone}
                onChange={(event) => setPhone(formatPhone(event.target.value))}
              />
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Só a coordenação e os líderes do Diaconato e a administração podem consultar. Eles veem seu nome, a placa e o WhatsApp.
          </p>
          <div className="mt-3 flex gap-2">
            <Button type="submit" size="lg" className="flex-1" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : "Salvar"}
            </Button>
            <Button type="button" size="lg" variant="secondary" disabled={saving} onClick={() => setStep("ask")}>
              Voltar
            </Button>
          </div>
        </form>
      )}

      {error && <p role="alert" className="mt-3 text-sm font-medium text-destructive">{error}</p>}
    </section>
  )
}
