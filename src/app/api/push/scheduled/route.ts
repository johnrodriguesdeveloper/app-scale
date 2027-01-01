import { after, NextRequest, NextResponse } from "next/server"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { SCALE_COLUMNS } from "@/features/my-scales/groupScales"
import { summarizeScales } from "@/features/notifications/scaleSummary"
import { sendPush } from "@/lib/push"
import { createClient } from "@/lib/supabase/server"
import { createServiceRoleClient } from "@/lib/supabase/service-role"
import { getTodayDateStr } from "@/lib/today"

// Time for the leader to fix a mistake, and to add the same person to other services in one notification.
const WAIT_MS = 60_000

export const maxDuration = 90

// Tells a member about the assignments they were not told about yet.
export async function POST(request: NextRequest) {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser()
  if (!user) return new NextResponse("Unauthorized", { status: 401 })

  const { memberId } = await request.json()
  if (typeof memberId !== "string") return new NextResponse("Bad Request", { status: 400 })

  const supabase = createServiceRoleClient()
  const getNewest = async () => {
    const { data } = await supabase
      .from("rosters")
      .select("created_at")
      .eq("member_id", memberId)
      .is("notified_at", null)
      .gte("schedule_date", getTodayDateStr())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .throwOnError()
    return data?.created_at ?? ""
  }

  const newest = await getNewest()
  if (!newest) return new NextResponse(null, { status: 204 })

  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, WAIT_MS))
    // A later assignment has its own call, which tells about all of them.
    if ((await getNewest()) > newest) return

    // Marking them in the same step that reads them keeps simultaneous calls from notifying twice.
    const { data: scales } = await supabase
      .from("rosters")
      .update({ notified_at: new Date().toISOString() })
      .eq("member_id", memberId)
      .is("notified_at", null)
      .gte("schedule_date", getTodayDateStr())
      .select(SCALE_COLUMNS)
      .throwOnError()

    const userId = scales[0]?.department_members.user_id
    if (!userId || userId === user.id) return

    const { count, body } = summarizeScales(scales, (scale) => {
      const day = format(parseISO(scale.schedule_date), "EEEEEE, d 'de' MMMM", { locale: ptBR })
      return `${day[0].toUpperCase()}${day.slice(1)}, ${scale.services}: ${scale.department_functions?.name}`
    })
    const department = scales[0].departments?.name
    await sendPush(supabase, [
      {
        userId,
        title: count === 1 ? `Nova escala em ${department}` : `${count} novas escalas em ${department}`,
        body,
        url: "/my-scales",
      },
    ])
  })

  return new NextResponse(null, { status: 202 })
}
