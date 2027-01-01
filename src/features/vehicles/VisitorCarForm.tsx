"use client"

import { useState } from "react"
import { Car, Loader2, Phone, User } from "lucide-react"
import { IconInput } from "@/components/form/icon-input"
import { Button } from "@/components/ui/button"
import { formatPhone } from "@/lib/phone"
import { createClient } from "@/lib/supabase/client"
import { checkPlate, cleanPlate } from "./plate"

export interface VisitorCar {
  // Missing while the car is not registered yet.
  id?: string
  name: string
  phone: string
  plate: string
}

interface VisitorCarFormProps {
  car: VisitorCar
  onSaved: (plate: string) => void
  onCancel: () => void
}

export function VisitorCarForm({ car, onSaved, onCancel }: VisitorCarFormProps) {
  const [name, setName] = useState(car.name)
  const [phone, setPhone] = useState(car.phone)
  const [plate, setPlate] = useState(car.plate)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const save = async () => {
    setSaving(true)
    setError("")
    try {
      if (!name.trim()) throw new Error("Preencha o nome.")
      if (phone.length < 14) throw new Error("Preencha o telefone com DDD.")
      checkPlate(plate)
      const fields = { p_full_name: name, p_phone: phone, p_plate: plate }
      const { error } = car.id
        ? await createClient().rpc("update_visitor_vehicle", { p_id: car.id, ...fields })
        : await createClient().rpc("add_visitor_vehicle", fields)
      if (error?.code === "23505") throw new Error("Esta placa já foi cadastrada. Procure por ela na busca.")
      if (error?.code === "P0002") throw new Error(error.message)
      if (error) throw new Error("Não foi possível salvar. Tente novamente.")
      onSaved(plate)
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar.")
      setSaving(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <div>
        <h2 className="text-lg font-bold">{car.id ? "Editar carro" : "Cadastrar carro"}</h2>
        <p className="text-sm text-muted-foreground">Para quem não usa o app.</p>
      </div>
      <div>
        <label htmlFor="visitor-name" className="mb-2 block text-sm font-medium text-muted-foreground">Nome</label>
        <IconInput
          id="visitor-name"
          icon={User}
          autoFocus
          required
          maxLength={120}
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div>
        <label htmlFor="visitor-phone" className="mb-2 block text-sm font-medium text-muted-foreground">Telefone</label>
        <IconInput
          id="visitor-phone"
          icon={Phone}
          type="tel"
          required
          autoComplete="off"
          placeholder="(DD) 99999-9999"
          value={phone}
          onChange={(event) => setPhone(formatPhone(event.target.value))}
        />
      </div>
      <div>
        <label htmlFor="visitor-plate" className="mb-2 block text-sm font-medium text-muted-foreground">Placa</label>
        <IconInput
          id="visitor-plate"
          icon={Car}
          required
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABC1D23"
          value={plate}
          onChange={(event) => setPlate(cleanPlate(event.target.value))}
        />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="flex-1" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : car.id ? "Salvar alterações" : "Salvar carro"}
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
