import { Calendar, CircleCheck, Home, User, Users } from "lucide-react"

export const navItems = [
  { href: "/", label: "Início", icon: Home },
  { href: "/my-scales", label: "Agenda", icon: Calendar },
  { href: "/availability", label: "Disponível", icon: CircleCheck },
  { href: "/departments", label: "Departamentos", icon: Users },
  { href: "/profile", label: "Perfil", icon: User },
] as const
