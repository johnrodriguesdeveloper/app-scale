"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2, MessageCircle, Pencil, Plus, Trash } from "lucide-react"
import { ConfirmModal } from "@/components/on-demand-modals"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { QueryError } from "@/components/query-error"
import { createClient } from "@/lib/supabase/client"
import { cleanPlate } from "./plate"
import { VisitorCarForm, type VisitorCar } from "./VisitorCarForm"

function whatsAppLink(phone: string, name: string, plate: string) {
  const message = `Olá, ${name.split(" ")[0]}! Aqui é do Diaconato. Precisamos falar com você sobre o seu carro, placa ${plate}.`
  return `https://wa.me/55${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`
}

export function PlateSearch() {
  const queryClient = useQueryClient()
  const [term, setTerm] = useState("")
  const [editing, setEditing] = useState<VisitorCar | null>(null)
  const [removing, setRemoving] = useState({ visible: false, id: "", name: "", plate: "" })
  const [deleting, setDeleting] = useState(false)
  const enabled = term.length >= 3
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["plates", term],
    enabled,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await createClient().rpc("search_plates", { p_term: term }).abortSignal(signal).throwOnError()
      return data
    },
  })

  const removeCar = async () => {
    setDeleting(true)
    const { error } = await createClient().rpc("delete_visitor_vehicle", { p_id: removing.id })
    if (error) window.alert("Não foi possível excluir. Tente novamente.")
    else await queryClient.invalidateQueries({ queryKey: ["plates"] })
    setDeleting(false)
    setRemoving((current) => ({ ...current, visible: false }))
  }

  if (editing) {
    return (
      <div className="p-4">
        <VisitorCarForm
          car={editing}
          onCancel={() => setEditing(null)}
          onSaved={(plate) => {
            // Show the car that was just saved.
            setTerm(plate)
            setEditing(null)
            // The search may already be on this plate, with the result from before saving.
            void queryClient.invalidateQueries({ queryKey: ["plates"] })
          }}
        />
      </div>
    )
  }

  return (
    <div className="p-4">
      <Input
        autoFocus
        aria-label="Placa do carro"
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="ABC1D23"
        className="h-14 text-center text-xl font-bold tracking-widest"
        value={term}
        onChange={(event) => setTerm(cleanPlate(event.target.value))}
      />
      <div aria-live="polite" className="mt-4 flex flex-col gap-3">
        {!enabled ? (
          <p className="text-center text-sm text-muted-foreground">Digite pelo menos 3 letras ou números da placa.</p>
        ) : isError ? (
          <QueryError retry={() => void refetch()} />
        ) : isPending ? (
          <Loader2 aria-label="Buscando" className="mx-auto size-6 animate-spin text-primary" />
        ) : data.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">Nenhuma placa cadastrada com “{term}”.</p>
        ) : (
          data.map((car) => (
            <div key={`${car.visitor_id ?? car.user_id} ${car.plate}`} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 wrap-anywhere">
                  <p className="text-lg font-bold">{car.full_name}</p>
                  <p className="font-mono tracking-widest text-muted-foreground">{car.plate}</p>
                  {car.visitor_id && <p className="mt-1 text-sm text-muted-foreground">Não usa o app</p>}
                </div>
                {car.visitor_id && (
                  <div className="flex gap-2">
                    <Button
                      size="icon-lg"
                      variant="ghost"
                      className="bg-primary/10 text-primary"
                      aria-label={`Editar carro de ${car.full_name}`}
                      onClick={() =>
                        setEditing({ id: car.visitor_id!, name: car.full_name, phone: car.phone ?? "", plate: car.plate })
                      }
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-lg"
                      variant="destructive"
                      aria-label={`Excluir carro de ${car.full_name}`}
                      onClick={() =>
                        setRemoving({ visible: true, id: car.visitor_id!, name: car.full_name, plate: car.plate })
                      }
                    >
                      <Trash />
                    </Button>
                  </div>
                )}
              </div>
              {car.phone ? (
                <Button asChild size="lg" className="mt-3 w-full">
                  <a href={whatsAppLink(car.phone, car.full_name, car.plate)} target="_blank" rel="noreferrer">
                    <MessageCircle /> Chamar no WhatsApp
                  </a>
                </Button>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Sem telefone cadastrado.</p>
              )}
            </div>
          ))
        )}
      </div>
      <Button size="lg" variant="outline" className="mt-6 w-full" onClick={() => setEditing({ name: "", phone: "", plate: term })}>
        <Plus /> Cadastrar carro de quem não usa o app
      </Button>
      <ConfirmModal
        visible={removing.visible}
        title="Excluir carro"
        message={`Excluir o carro de ${removing.name}, placa ${removing.plate}?`}
        isDestructive
        loading={deleting}
        onConfirm={removeCar}
        onCancel={() => setRemoving((current) => ({ ...current, visible: false }))}
      />
    </div>
  )
}
