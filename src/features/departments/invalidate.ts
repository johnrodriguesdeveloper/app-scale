import type { Query, QueryClient } from "@tanstack/react-query"

const ASSIGNMENTS = ["roster-month", "my-scales", "scale-team", "department-report"]
const DEPARTMENTS = [
  ...ASSIGNMENTS,
  "departments",
  "department-details",
  "department-leaders",
  "department-requests",
  "department-settings",
  "member-list",
  "roster-structure",
  "roster-can-edit",
]

async function invalidate(client: QueryClient, scopes: string[]) {
  const filter = { predicate: ({ queryKey }: Query) => scopes.includes(queryKey[0] as string) }
  // A prefetch started before the write must not make the old result fresh again.
  await client.cancelQueries(filter)
  await client.invalidateQueries(filter)
}

export const invalidateAssignments = (client: QueryClient) => invalidate(client, ASSIGNMENTS)
export const invalidateDepartments = (client: QueryClient) => invalidate(client, DEPARTMENTS)
