"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/supabase/client"

// The query cache outlives the login, so drop it when the account changes.
export function SessionCache({ userId }: { userId: string }) {
  const client = useQueryClient()
  const router = useRouter()

  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== userId)) {
        client.clear()
        router.refresh()
      }
    })
    return () => data.subscription.unsubscribe()
  }, [client, router, userId])

  return null
}
