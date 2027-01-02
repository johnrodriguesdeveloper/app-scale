import { normalizeSearch } from "@/lib/search"

// The worship team in the order people read it: who leads, who sings, then the band.
const WORSHIP_ORDER = ["ministro", "vocal", "back", "teclado", "guitarra", "violao", "baixo", "bateria", "percussao", "sax"]

const rank = (name: string) => {
  const index = WORSHIP_ORDER.findIndex((word) => normalizeSearch(name).startsWith(word))
  return index < 0 ? WORSHIP_ORDER.length : index
}

/** Worship functions first and in their order. Other functions stay in alphabetical order. */
export const compareFunctionNames = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b, "pt-BR", { numeric: true })

export const sortFunctions = <T extends { name: string }>(functions: T[] | null) =>
  [...(functions ?? [])].sort((a, b) => compareFunctionNames(a.name, b.name))
