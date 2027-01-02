import { createLucideIcon, Users, type LucideIcon } from "lucide-react"

// Drawn for this app on lucide's 24px grid, so they match the other icons.
const draw = (name: string, ...paths: string[]) => createLucideIcon(name, paths.map((d) => ["path", { d, key: d }]))

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

/** The first entry with a word in the department's name wins. Words have no accents. */
const ICONS: [words: string[], icon: LucideIcon][] = [
  // A conversation with care.
  [["conselh", "aconselh"], draw("counsel",
    "M5 3h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
    "M12 13.5 9 10.6a1.9 1.9 0 0 1 3-2.3 1.9 1.9 0 0 1 3 2.3z")],
  // A shopping bag with a cross.
  [["shop", "loja", "livraria"], draw("church-shop",
    "M5 8h14l1 13H4z", "M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8", "M12 11.5v6", "M10 13.5h4")],
  // Open hands that serve with love.
  [["diacon"], draw("serving-hands",
    "M12 11 8.4 7.4a2.4 2.4 0 0 1 3.6-3.1 2.4 2.4 0 0 1 3.6 3.1z",
    "M2 12v4a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5v-4", "M2 12c3 0 5 1.5 6 4h8c1-2.5 3-4 6-4")],
  // Song lyrics on the church screen.
  [["projec"], draw("lyrics-screen",
    "M3 3h18", "M5 3v12h14V3", "M9 7h6", "M10 11h4", "M12 15v3", "m8 21 4-3 4 3")],
  // Faders of a sound desk.
  [["sonoplast", "som"], draw("sound-desk",
    "M5 3v8", circle(5, 13, 2), "M5 15v6", "M12 3v3", circle(12, 8, 2), "M12 10v11", "M19 3v11", circle(19, 16, 2), "M19 18v3")],
  // A camera with its flash.
  [["foto", "stories"], draw("church-photo",
    "M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z", circle(12, 13, 3.5), "M18 10.5h.01")],
  // The service going out live.
  [["transmiss"], draw("live-broadcast",
    "m10.5 9.5 4 2.5-4 2.5z", "M7.8 16.2a6 6 0 0 1 0-8.4", "M16.2 7.8a6 6 0 0 1 0 8.4", "M4.9 19.1a10 10 0 0 1 0-14.2", "M19.1 4.9a10 10 0 0 1 0 14.2")],
  [["midia"], draw("church-media",
    "M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "m10 8 5 2.5-5 2.5z", "M12 17v4", "M8 21h8")],
  [["music", "louvor", "coral"], draw("worship-notes",
    circle(6.5, 18, 2.5), circle(17.5, 16, 2.5), "M9 18V5l11-2v13", "m9 9 11-2")],
  // A baby bottle.
  [["bercario"], draw("nursery",
    "M10 6V4a2 2 0 0 1 4 0v2", "M7.5 6h9v3h-9z", "M8 9v10a2.5 2.5 0 0 0 2.5 2.5h3A2.5 2.5 0 0 0 16 19V9", "M13 13h3", "M13 17h3")],
  // Toy blocks.
  [["maternal"], draw("toy-blocks",
    "M8 4h8v8H8z", "M4 12h8v8H4z", "M12 12h8v8h-8z")],
  // A flower.
  [["jardim"], draw("garden",
    "M7 3.5 9.5 6 12 3l2.5 3L17 3.5V9A5 5 0 0 1 7 9z", "M12 14v7.5", "M12 21c-3.5 0-5.5-1.5-6-4.5 3.5 0 5.5 1.5 6 4.5z", "M12 21c3.5 0 5.5-1.5 6-4.5-3.5 0-5.5 1.5-6 4.5z")],
  // A school backpack.
  [["junior"], draw("backpack",
    "M6 11a6 6 0 0 1 12 0v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z", "M9.5 5.5V4A1.5 1.5 0 0 1 11 2.5h2A1.5 1.5 0 0 1 14.5 4v1.5", "M9 21v-5h6v5", "M10 11h4", "M6 13H4.5A1.5 1.5 0 0 0 3 14.5v3A1.5 1.5 0 0 0 4.5 19H6", "M18 13h1.5a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5H18")],
  // A flag at the top of the mountain.
  [["lider"], draw("leadership",
    "m2 21 8-10 4 5 2-2.5 6 7.5z", "M10 11V2.5L15.5 5 10 7.5")],
  [["secretaria"], draw("office",
    "M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3", "M9 2.5h6v4H9z", "m8 12 1.5 1.5L12 11", "M15 12.5h1", "M8 17h8")],
  // A church building.
  [["igreja"], draw("church-building",
    "M12 2v6", "M10 4h4", "m6 12 6-4 6 4v9H6z", "M6 14.5 2 17v4h4", "m18 14.5 4 2.5v4h-4", "M10 21v-3a2 2 0 0 1 4 0v3")],
  // A smiling child.
  [["infantil", "crianca", "kids"], draw("child",
    circle(12, 13, 8.5), "M12 4.5c0-1.5 1-2.5 2.5-2.5", "M9 11.5h.01", "M15 11.5h.01", "M8.5 15.5a4.5 4.5 0 0 0 7 0")],
]

export function getDepartmentIcon(name: string): LucideIcon {
  const plain = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  return ICONS.find(([words]) => words.some((word) => new RegExp(`\\b${word}`).test(plain)))?.[1] ?? Users
}
