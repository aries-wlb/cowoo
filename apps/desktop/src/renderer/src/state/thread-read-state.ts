import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useWorkspaceStore } from './workspace-store'

const useReadThrough = create<Record<string, number>>()(
  persist(() => ({}), { name: 'cowoo.threadReadThrough' })
)
const useLiveCompletion = create<Record<string, number>>(() => ({}))

export function recordThreadCompletion(threadId: string, at: number) {
  if (at > (useLiveCompletion.getState()[threadId] ?? 0))
    useLiveCompletion.setState({ [threadId]: at })
}

export function useUnreadCompletion(threadId: string, savedCompletion = 0) {
  const latest = useLiveCompletion((s) => Math.max(savedCompletion, s[threadId] ?? 0))
  return useReadThrough((s) => latest > (s[threadId] ?? 0))
}

export function useMarkVisibleThreadRead(projectId: string | null, threadId: string | null) {
  const saved = useWorkspaceStore((s) =>
    projectId && threadId
      ? (s.threadsByProject[projectId]?.find((t) => t.id === threadId)?.lastCompletedAt ?? 0)
      : 0
  )
  const latest = useLiveCompletion((s) => Math.max(saved, threadId ? (s[threadId] ?? 0) : 0))
  useEffect(() => {
    if (!threadId || !latest) return
    const mark = () => {
      if (
        document.visibilityState === 'visible' &&
        document.hasFocus() &&
        latest > (useReadThrough.getState()[threadId] ?? 0)
      )
        useReadThrough.setState({ [threadId]: latest })
    }
    mark()
    window.addEventListener('focus', mark)
    document.addEventListener('visibilitychange', mark)
    return () => {
      window.removeEventListener('focus', mark)
      document.removeEventListener('visibilitychange', mark)
    }
  }, [threadId, latest])
}
