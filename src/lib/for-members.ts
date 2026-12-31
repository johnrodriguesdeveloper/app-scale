// PostgREST returns at most 1000 rows, so ask only for the people needed, in short in(...) URLs.
export async function forMembers<T>(userIds: string[], load: (batch: string[]) => PromiseLike<{ data: T[] | null }>) {
  const ids = [...new Set(userIds)]
  const batches: PromiseLike<{ data: T[] | null }>[] = []
  for (let i = 0; i < ids.length; i += 80) batches.push(load(ids.slice(i, i + 80)))
  return (await Promise.all(batches)).flatMap(({ data }) => data ?? [])
}
