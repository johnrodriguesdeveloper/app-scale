import { cn } from "@/lib/utils"

interface EveningChoiceProps {
  label: string
  hours: string[]
  /** One answer per hour, in the same order. */
  value: boolean[]
  disabled: boolean
  /** Shown when the member is available at only part of the evening. */
  partialNotice: string
  onChange: (value: boolean[]) => void
}

export function EveningChoice({ label, hours, value, disabled, partialNotice, onChange }: EveningChoiceProps) {
  const options = [
    { text: `Posso às ${hours.join(" e ")}`, answer: hours.map(() => true) },
    ...hours.map((hour) => ({ text: `Só às ${hour}`, answer: hours.map((h) => h === hour) })),
    { text: "Não posso", answer: hours.map(() => false) },
  ]

  return (
    <div>
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-2">
        {options.map(({ text, answer }) => {
          const selected = answer.every((available, i) => available === value[i])
          return (
            <button
              key={text}
              type="button"
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => !selected && onChange(answer)}
              className={cn(
                "min-h-11 rounded-xl border px-2 py-2 text-xs font-semibold disabled:opacity-50",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {text}
            </button>
          )
        })}
      </div>
      {value.some(Boolean) && !value.every(Boolean) && (
        <p className="mt-2 text-xs font-medium text-warning">{partialNotice}</p>
      )}
    </div>
  )
}
