/** Case- and accent-insensitive, so "jose" finds "José". */
export function normalizeSearch(text: string) {
  return text.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
}
