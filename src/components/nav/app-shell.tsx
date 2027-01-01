"use client"

import { MemberLink as Link } from "@/components/nav/member-link"
import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { preloadWhenIdle } from "@/lib/preload"
import { navItems } from "./nav-items"
import { InstallAppButton } from "./install-app-button"
import { MobileMenu } from "./mobile-menu"
import { cn } from "@/lib/utils"

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const client = useQueryClient()

  // From the home page, load the other tabs one at a time while the browser is idle.
  useEffect(() => {
    if (pathname !== "/") return
    return preloadWhenIdle(
      async () => {
        router.prefetch("/my-scales")
        const { myScalesQuery } = await import("@/features/my-scales/useMyScales")
        await client.prefetchQuery(myScalesQuery)
      },
      async () => {
        router.prefetch("/departments")
        const { departmentsQuery } = await import("@/features/departments/useDepartments")
        await client.prefetchQuery(departmentsQuery)
      },
      async () => {
        router.prefetch("/availability")
        const { prefetchAvailability } = await import("@/features/availability/useAvailability")
        await prefetchAvailability(client)
      },
      async () => router.prefetch("/profile")
    )
  }, [client, pathname, router])

  const items = navItems.map((item) => ({
    ...item,
    isActive: pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`)),
  }))

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border p-4 md:flex">
        <div className="mb-6 px-3 text-lg font-bold">Escala Verbo</div>
        <nav aria-label="Menu" className="flex flex-col gap-1">
          {items.map(({ href, label, icon: Icon, isActive }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-semibold transition-colors",
                isActive ? "bg-primary/15 text-link" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
        <InstallAppButton className="mt-auto w-full" />
      </aside>

      <MobileMenu items={items} />

      <main className="min-w-0 flex-1 pb-[env(safe-area-inset-bottom)]">{children}</main>
    </div>
  )
}
