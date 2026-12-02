import type { Thread, ThreadStatus } from '@cowoo/shared'

export function upsertById<T extends { readonly id: string }>(
  list: readonly T[],
  incoming: T,
  prepend = false
): T[] {
  const found = list.some((item) => item.id === incoming.id)
  if (found) {
    return list.map((item) => (item.id === incoming.id ? incoming : item))
  }
  return prepend ? [incoming, ...list] : [...list, incoming]
}

export function patchThreadStatusInRecord(
  threadsByProject: Readonly<Record<string, Thread[]>>,
  threadId: string,
  status: ThreadStatus
): Record<string, Thread[]> | null {
  for (const [projectId, threads] of Object.entries(threadsByProject)) {
    if (threads.some((item) => item.id === threadId)) {
      return {
        ...threadsByProject,
        [projectId]: threads.map((item) => (item.id === threadId ? { ...item, status } : item))
      }
    }
  }
  return null
}
