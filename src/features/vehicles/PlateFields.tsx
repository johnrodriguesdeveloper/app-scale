"use client"

import { Car, Plus, X } from "lucide-react"
import { IconInput } from "@/components/form/icon-input"
import { Button } from "@/components/ui/button"
import { cleanPlate, MAX_PLATES } from "./plate"

interface PlateFieldsProps {
  // Id of the first field, for the label.
  id: string
  // Always has at least one item, which may be empty.
  plates: string[]
  onChange: (plates: string[]) => void
  required?: boolean
  autoFocus?: boolean
}

export function PlateFields({ id, plates, onChange, required, autoFocus }: PlateFieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      {plates.map((plate, index) => (
        <IconInput
          key={index}
          id={index === 0 ? id : undefined}
          aria-label={index === 0 ? undefined : `Placa do carro ${index + 1}`}
          icon={Car}
          required={required && index === 0}
          autoFocus={index === 0 ? autoFocus : !plate}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABC1D23"
          value={plate}
          onChange={(event) => onChange(plates.map((item, i) => (i === index ? cleanPlate(event.target.value) : item)))}
          endAdornment={
            plates.length > 1 && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remover placa ${plate || index + 1}`}
                onClick={() => onChange(plates.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
            )
          }
        />
      ))}
      {plates.length < MAX_PLATES && plates.every(Boolean) && (
        <Button type="button" variant="ghost" className="self-start text-primary" onClick={() => onChange([...plates, ""])}>
          <Plus /> Adicionar outro carro
        </Button>
      )}
    </div>
  )
}
