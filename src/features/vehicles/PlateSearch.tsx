"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { QueryError } from "@/components/query-error"
import { createClient } from "@/lib/supabase/client"
import { cleanPlate } from "./plate"

function whatsAppLink(phone: string, name: string, plate: string) {
  const message = `Olá, ${name.split(" ")[0]}! Aqui é do Diaconato. Precisamos falar com você sobre o seu carro, placa ${plate}.`
  return `https://wa.me/55${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`
}

export function PlateSearch() {
  const [term, setTerm] = useState("")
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
            <div key={car.user_id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="text-lg font-bold">{car.full_name}</p>
              <p className="font-mono tracking-widest text-muted-foreground">{car.plate}</p>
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
    </div>
  )
}
