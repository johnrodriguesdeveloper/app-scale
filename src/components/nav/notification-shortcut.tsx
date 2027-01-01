"use client"

import { Bell, ChevronRight } from "lucide-react"
import { pressableRowClass, RowContent } from "@/components/page"
import { usePushSubscription } from "@/features/pwa/usePushSubscription"
import { cn } from "@/lib/utils"

export function NotificationShortcut({ isLeader }: { isLeader: boolean }) {
  const { isSupported, isSubscribed, loading, subscribe } = usePushSubscription()

  if (!isSupported || isSubscribed) return null

  return (
    <button onClick={subscribe} disabled={loading} className={cn(pressableRowClass, "disabled:opacity-50")}>
      <RowContent
        icon={Bell}
        title="Ativar notificações"
        detail={
          isLeader
            ? "Receba pedidos de entrada e lembretes de escala e disponibilidade"
            : "Receba lembretes de escala e disponibilidade"
        }
      />
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
    </button>
  )
}
