"use client"

import { use, useEffect, useRef } from "react"
import { useRouter, useSelectedLayoutSegment } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { MemberLink as Link } from "@/components/nav/member-link"
import { BackLink, pillClass, pillRowClass } from "@/components/page"
import { useDepartmentDetails } from "@/features/departments/useDepartmentDetails"
import { preloadWhenIdle } from "@/lib/preload"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

// The department whose coordinators search plates, as in the database rule.
const PLATES_DEPARTMENT = "Diaconato"

export default function DepartmentLayout({ params, children }: { params: Promise<{ id: string }>; children: React.ReactNode }) {
  const { id } = use(params)
  const segment = useSelectedLayoutSegment()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { department, memberCount, isLeader, loading } = useDepartmentDetails(id)
  const selectedTab = useRef<HTMLAnchorElement>(null)
  const ready = !!department

  const { data: canSearchPlates } = useQuery({
    queryKey: ["can-search-plates"],
    queryFn: async () => (await createClient().rpc("can_search_plates").throwOnError()).data,
    enabled: department?.name === PLATES_DEPARTMENT,
  })

  useEffect(() => {
    if (!ready) return
    return preloadWhenIdle(
      async () => {
        router.prefetch(`/departments/${id}/roster`)
        const { prefetchRoster } = await import("@/features/roster/useDepartmentRosterGrid")
        await prefetchRoster(queryClient, id)
      },
      async () => {
        router.prefetch(`/departments/${id}/members`)
        const { memberListQuery } = await import("@/features/departments/useMemberList")
        await queryClient.prefetchQuery(memberListQuery(id))
      }
    )
  }, [id, queryClient, ready, router])

  const tabs = [
    { segment: "roster", label: "Escala" },
    ...(department?.name === PLATES_DEPARTMENT && canSearchPlates ? [{ segment: "plates", label: "Placas" }] : []),
    { segment: "members", label: "Membros" },
    ...(isLeader ? [{ segment: "report", label: "Relatório" }] : []),
    { segment: null, label: "Geral" },
  ]

  useEffect(() => {
    selectedTab.current?.scrollIntoView({ inline: "center", block: "nearest" })
  }, [segment, tabs.length])

  if (!loading && !department) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        <BackLink href="/departments" />
        <p>Departamento não encontrado.</p>
      </div>
    )
  }

  // Leadership and settings open from the general page.
  const current = tabs.some((tab) => tab.segment === segment) ? segment : null

  return (
    <div className={cn("mx-auto w-full max-w-2xl px-4 pt-3 pb-10 md:pt-6", segment === "roster" && "lg:max-w-none lg:px-6")}>
      <header className="flex min-h-11 items-center gap-3">
        <BackLink href={department?.parent_id ? `/departments/${department.parent_id}` : "/departments"} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight font-bold tracking-tight wrap-anywhere">{department?.name}</h1>
          {department && (
            <p className="text-sm text-muted-foreground">{memberCount === 1 ? "1 pessoa" : `${memberCount} pessoas`}</p>
          )}
        </div>
      </header>
      <nav aria-label="Partes do departamento" className={`${pillRowClass} mt-4 mb-5`}>
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            ref={tab.segment === current ? selectedTab : undefined}
            href={`/departments/${id}${tab.segment ? `/${tab.segment}` : ""}`}
            aria-current={tab.segment === current ? "page" : undefined}
            className={pillClass(tab.segment === current)}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  )
}
