"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import { Dialog } from "radix-ui"
import { cn } from "@/lib/utils"
import { InstallAppButton } from "./install-app-button"
import { MemberLink } from "./member-link"
import type { navItems } from "./nav-items"

interface MobileMenuProps {
  items: ((typeof navItems)[number] & { isActive: boolean })[]
}

const barClass = "flex h-16 shrink-0 items-center justify-between pr-4 pl-1"
const toggleClass =
  "flex size-12 items-center justify-center rounded-full transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"

export function MobileMenu({ items }: MobileMenuProps) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [menuPath, setMenuPath] = useState(pathname)

  // The phone's back button changes the page without touching a menu link.
  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setOpen(false)
  }

  // Every other page has a back button, which takes the menu button's place.
  const isMainPage = items.some((item) => item.href === pathname)

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <header className="sticky top-0 z-40 bg-background pt-[env(safe-area-inset-top)] md:hidden">
        <div className={barClass}>
          {isMainPage ? (
            <Dialog.Trigger aria-label="Abrir menu" className={toggleClass}>
              <MenuBars />
            </Dialog.Trigger>
          ) : (
            <span />
          )}
          <Brand />
        </div>
      </header>

      <Dialog.Portal>
        <Dialog.Overlay className="menu-overlay fixed inset-0 z-50 bg-black/60" />
        {/* The panel's bar sits exactly over the page's bar, so the button turns into the X in place. */}
        <Dialog.Content
          aria-describedby={undefined}
          className="menu-panel fixed inset-y-0 left-0 z-50 flex w-76 max-w-[85vw] flex-col overflow-y-auto bg-card pt-[env(safe-area-inset-top)] pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none"
        >
          <div className={barClass}>
            <Dialog.Close aria-label="Fechar menu" className={toggleClass}>
              <MenuBars />
            </Dialog.Close>
            <Dialog.Title>
              <Brand />
            </Dialog.Title>
          </div>

          <nav aria-label="Menu" className="flex flex-col gap-1.5 px-3 py-4">
            {items.map(({ href, label, icon: Icon, isActive }, index) => (
              <Dialog.Close asChild key={href}>
                <MemberLink
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  style={{ animationDelay: `${90 + index * 45}ms` }}
                  className={cn(
                    "menu-item flex min-h-14 items-center gap-4 rounded-2xl px-4 text-lg font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isActive ? "bg-primary/15 text-link" : "text-foreground active:bg-muted"
                  )}
                >
                  <Icon className="size-6 shrink-0" />
                  {label}
                </MemberLink>
              </Dialog.Close>
            ))}
          </nav>

          <div className="mt-auto px-4">
            <InstallAppButton className="w-full" />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Brand() {
  return (
    <span className="text-xl font-extrabold tracking-tight">
      Escala <span className="text-link">Verbo</span>
    </span>
  )
}

function MenuBars() {
  return (
    <span aria-hidden className="menu-bars flex w-6 flex-col gap-1.25">
      <span />
      <span />
      <span />
    </span>
  )
}
