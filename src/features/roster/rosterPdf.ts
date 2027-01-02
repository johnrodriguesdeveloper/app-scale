import { format, startOfWeek } from "date-fns"
import { ptBR } from "date-fns/locale"
import { jsPDF } from "jspdf"

export interface RosterPdfCard {
  date: Date
  serviceId: string
  service: string
  people: { role: string; name: string }[]
}

// Sizes in points. The page is as large as the month needs, because people read it on a phone.
const MARGIN = 28
const GAP = 12
const CARD_WIDTH = 176
const PAD = 12
const CARD_HEADER = 46
const ROLE_HEIGHT = 12
const NAME_HEIGHT = 15
const PERSON_GAP = 8
const PAGE_HEADER = 74

const BLUE = "#2f6bf3"
const INK = "#10172b"
const GRAY = "#5b6478"

// The built-in PDF fonts only have Latin-1, which covers Portuguese but not emoji.
const clean = (text: string) => text.normalize("NFC").replace(/[^\x20-\xff]/g, "").trim()
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1)

/** One page with a column for each service and a row for each week. */
export function createRosterPdf(department: string, month: Date, cards: RosterPdfCard[]) {
  const measure = new jsPDF({ unit: "pt" })
  const wrap = (text: string, size: number, font: "bold" | "normal") =>
    measure.setFont("helvetica", font).setFontSize(size).splitTextToSize(clean(text), CARD_WIDTH - 2 * PAD) as string[]

  const boxes = cards.map((card) => {
    const people = card.people.map(({ role, name }) => ({ role: wrap(role, 9.5, "normal"), name: wrap(name, 12.5, "bold") }))
    const height = people.reduce(
      (sum, { role, name }) => sum + role.length * ROLE_HEIGHT + name.length * NAME_HEIGHT + PERSON_GAP,
      CARD_HEADER + PAD + 2
    )
    return { ...card, people, height, week: format(startOfWeek(card.date), "yyyy-MM-dd") }
  })

  const services = [...new Set([...boxes].sort((a, b) => a.date.getDay() - b.date.getDay()).map((box) => box.serviceId))]
  const weeks = [...new Set(boxes.map((box) => box.week))].sort()
  const rowHeights = weeks.map((week) => Math.max(...boxes.filter((box) => box.week === week).map((box) => box.height)))

  // A title needs room even when the department has a single service.
  const width = Math.max(2 * MARGIN + services.length * (CARD_WIDTH + GAP) - GAP, 420)
  const height = MARGIN + PAGE_HEADER + rowHeights.reduce((sum, row) => sum + row + GAP, 0) - GAP + MARGIN
  const doc = new jsPDF({ unit: "pt", format: [width, height], orientation: width > height ? "landscape" : "portrait" })

  const title = `${department}, escala de ${format(month, "MMMM 'de' yyyy", { locale: ptBR })}`
  doc.setProperties({ title })
  doc.setFont("helvetica", "bold").setFontSize(26).setTextColor(INK)
  doc.text(clean(department), MARGIN, MARGIN + 22, { maxWidth: width - 2 * MARGIN })
  doc.setFont("helvetica", "normal").setFontSize(15).setTextColor(GRAY)
  doc.text(clean(`Escala de ${format(month, "MMMM 'de' yyyy", { locale: ptBR })}`), MARGIN, MARGIN + 44)

  let top = MARGIN + PAGE_HEADER
  weeks.forEach((week, row) => {
    for (const box of boxes.filter((item) => item.week === week)) {
      const left = MARGIN + services.indexOf(box.serviceId) * (CARD_WIDTH + GAP)
      doc.setFillColor("#eef2fd").roundedRect(left, top, CARD_WIDTH, rowHeights[row], 8, 8, "F")
      doc.setFillColor(BLUE).roundedRect(left, top, CARD_WIDTH, CARD_HEADER, 8, 8, "F")
      doc.rect(left, top + CARD_HEADER - 8, CARD_WIDTH, 8, "F")
      doc.setTextColor("#ffffff").setFont("helvetica", "bold").setFontSize(15)
      doc.text(clean(capitalize(format(box.date, "EEEEEE, d/MM", { locale: ptBR }))), left + PAD, top + 20)
      doc.setFont("helvetica", "normal").setFontSize(11)
      doc.text(clean(box.service), left + PAD, top + 36)

      let y = top + CARD_HEADER + PAD
      for (const { role, name } of box.people) {
        doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(GRAY)
        for (const line of role) doc.text(line, left + PAD, (y += ROLE_HEIGHT) - 4)
        doc.setFont("helvetica", "bold").setFontSize(12.5).setTextColor(INK)
        for (const line of name) doc.text(line, left + PAD, (y += NAME_HEIGHT) - 4)
        y += PERSON_GAP
      }
    }
    top += rowHeights[row] + GAP
  })

  const fileName = `Escala ${department} ${format(month, "MMMM yyyy", { locale: ptBR })}.pdf`.replace(/[\\/:*?"<>|]+\s*/g, "")
  return new File([doc.output("blob")], fileName, { type: "application/pdf" })
}
