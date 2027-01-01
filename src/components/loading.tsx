import { Loader2 } from "lucide-react"

export function Loading() {
  return (
    <div role="status" aria-label="Carregando" className="flex justify-center py-20">
      <Loader2 className="size-8 animate-spin text-link" />
    </div>
  )
}
