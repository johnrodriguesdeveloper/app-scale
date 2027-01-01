// Formats digits as (DD) 99999-9999 while the person types.
export function formatPhone(text: string) {
  const digits = text.replace(/\D/g, "").slice(0, 11)
  if (digits.length > 7) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  if (digits.length > 2) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  return digits
}
