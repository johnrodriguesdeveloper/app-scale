import { useEffect, useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { fetchContacts } from "@/lib/contacts"
import { createClient } from "@/lib/supabase/client"

export function useProfileSearch(departmentId: string, role: "member" | "leader", enabled: boolean, organizationId?: string | null) {
  const [text, setText] = useState("")
  const term = text.trim()
  const [settled, setSettled] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => setSettled(term), 300)
    return () => clearTimeout(timer)
  }, [term])

  const leader = role === "leader"
  const eligible = enabled && (!leader || (!!organizationId && term.length >= 3))
  const size = leader ? 10 : 20
  const query = useInfiniteQuery({
    queryKey: ["candidates", departmentId, organizationId, role, term],
    enabled: eligible && term === settled,
    gcTime: 0,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      // Exclude existing assignments before pagination, including on large teams.
      const relation = leader ? "department_leaders" : "department_members"
      let request = createClient().from("profiles")
        .select(`id, full_name, avatar_url, ${relation}()`)
        .eq(`${relation}.department_id`, departmentId)
        .is(relation, null)
      if (leader) request = request.eq("organization_id", organizationId!).neq("org_role", "master")
      if (term) request = request.ilike("full_name", `%${term.replace(/[\\%_]/g, "\\$&")}%`)
      const { data } = await request.order("full_name").order("id")
        .range(pageParam, pageParam + size).abortSignal(signal).throwOnError()
      const rows = data.slice(0, size)
      const contacts = await fetchContacts(rows.map((row) => row.id))
      return { rows: rows.map((row) => ({ ...row, email: contacts.get(row.id)?.email })), next: data.length > size ? pageParam + size : undefined }
    },
    getNextPageParam: (page) => page.next,
  })
  return {
    text,
    setText,
    results: query.data?.pages.flatMap((page) => page.rows) ?? [],
    searching: eligible && query.isPending,
    failed: query.isError,
    retry: query.refetch,
    hasMore: query.hasNextPage,
    loadMore: query.fetchNextPage,
    loadingMore: query.isFetchingNextPage,
  }
}
