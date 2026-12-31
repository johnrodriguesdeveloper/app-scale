"use client"

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { QueryError } from "@/components/query-error"
import { fetchContacts } from "@/lib/contacts"
import { createClient } from "@/lib/supabase/client"
import { invalidateDepartments } from "./invalidate"
import type { DepartmentFunction } from "@/types/department"

export function JoinRequests({ departmentId, functions }: { departmentId: string; functions: DepartmentFunction[] }) {
  const client = useQueryClient()
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState("")
  // The database returns requests only to those who can answer them.
  const { data: requests = [], isError, refetch } = useQuery({
    queryKey: ["department-requests", departmentId],
    staleTime: 0,
    queryFn: async () => {
      const { data } = await createClient().from("department_join_requests")
        .select("user_id, function_ids, profiles(full_name)")
        .eq("department_id", departmentId).order("created_at").throwOnError()
      const contacts = await fetchContacts(data.map((request) => request.user_id))
      return data.map((request) => ({ ...request, email: contacts.get(request.user_id)?.email }))
    },
  })

  const answer = async (userId: string, approve: boolean) => {
    setSaving(userId)
    setError("")
    const db = createClient()
    const { error } = approve
      ? await db.rpc("approve_join_request", { p_user_id: userId, p_department_id: departmentId })
      : await db.from("department_join_requests").delete().eq("user_id", userId).eq("department_id", departmentId)
    if (error) setError(error.message)
    await invalidateDepartments(client)
    setSaving(null)
  }

  if (isError) return <QueryError retry={() => void refetch()} />
  if (!requests.length && !error) return null

  return (
    <section className="mx-4 rounded-xl border border-warning/30 bg-warning/10 p-4">
      <h2 className="text-lg font-semibold">Pedidos de entrada ({requests.length})</h2>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-destructive">{error}</p>}
      {requests.map((request) => {
        const name = request.profiles?.full_name || "Sem nome"
        const wanted = functions.filter((func) => request.function_ids.includes(func.id))
        return (
          <div key={request.user_id} className="mt-3 rounded-xl border border-border bg-card p-4">
            <p className="font-bold">{name}</p>
            {request.email && <p className="text-sm break-all text-muted-foreground">{request.email}</p>}
            {wanted.length > 0 && (
              <p className="mt-1 text-sm">Funções: {wanted.map((func) => func.name).join(", ")}</p>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                size="lg"
                className="flex-1"
                aria-label={`Aprovar ${name}`}
                disabled={saving !== null}
                onClick={() => answer(request.user_id, true)}
              >
                {saving === request.user_id ? <Loader2 className="size-4 animate-spin" /> : "Aprovar"}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="flex-1"
                aria-label={`Recusar ${name}`}
                disabled={saving !== null}
                onClick={() => answer(request.user_id, false)}
              >
                Recusar
              </Button>
            </div>
          </div>
        )
      })}
    </section>
  )
}
