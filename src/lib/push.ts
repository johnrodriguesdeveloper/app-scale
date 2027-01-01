import { sendNotification, setVapidDetails } from "web-push"
import type { createServiceRoleClient } from "@/lib/supabase/service-role"
import type { Database } from "@/types/database"

export interface PushMessage {
  userId: string
  title: string
  body: string
  url: string
  // A new notification replaces the one on screen with the same tag.
  tag?: string
}

async function sendOne(subscription: Database["public"]["Tables"]["push_subscriptions"]["Row"], payload: string) {
  try {
    await Promise.race([
      sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        payload
      ),
      new Promise((_resolve, reject) =>
        setTimeout(() => reject(new Error("web-push send timed out")), 10_000)
      ),
    ])
    return null
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode
    return statusCode === 404 || statusCode === 410 ? subscription.id : null
  }
}

// Sends each message to every device of its user and deletes expired subscriptions.
export async function sendPush(
  supabase: ReturnType<typeof createServiceRoleClient>,
  messages: PushMessage[]
) {
  setVapidDetails(
    "mailto:contato@escalaverbo.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  )

  const userIds = Array.from(new Set(messages.map((message) => message.userId)))
  const { data: subscriptions } = await supabase
    .from("push_subscriptions")
    .select("*")
    .in("user_id", userIds)

  const results = await Promise.all(
    messages.flatMap(({ userId, ...message }) => {
      const payload = JSON.stringify(message)
      return (subscriptions ?? [])
        .filter((subscription) => subscription.user_id === userId)
        .map((subscription) => sendOne(subscription, payload))
    })
  )

  const expiredIds = results.filter((id): id is string => id !== null)
  if (expiredIds.length > 0) {
    await supabase.from("push_subscriptions").delete().in("id", expiredIds)
  }
}
