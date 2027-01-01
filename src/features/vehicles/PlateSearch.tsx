"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { QueryError } from "@/components/query-error"
import { createClient } from "@/lib/supabase/client"
import { cleanPlate } from "./plate"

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
            </div>
          ))
        )}
      </div>
    </div>
  )
}
