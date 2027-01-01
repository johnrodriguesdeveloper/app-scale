import { groupScales } from "@/features/my-scales/groupScales"
import type { Scale, ScaleGroup } from "@/types/my-scales"

// Phones cut longer notifications.
const MAX_LINES = 4

/** One line for each entry the person sees in the agenda. */
export function summarizeScales(scales: Scale[], describe: (scale: ScaleGroup) => string) {
  const lines = groupScales(scales).map(describe)
  const shown = lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES - 1), `E mais ${lines.length - MAX_LINES + 1}`] : lines
  return { count: lines.length, body: shown.join("\n") }
}
