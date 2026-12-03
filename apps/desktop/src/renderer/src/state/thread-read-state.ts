import { useEffect } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useWorkspaceStore } from './workspace-store'

const BASELINE_KEY = '__baseline__'

const useReadThrough = create<Record<string, number>>()(
  persist(() => ({}), { name: 'cowoo.threadReadThrough' })
)
// Seed a one-time baseline so historical threads completed before this feature do not all appear unread.
if (!useReadThrough.getState()[BASELINE_KEY]) {
  useReadThrough.setState({ [BASELINE_KEY]: Date.now() })
}
const useLiveCompletion = create<Record<string, number>>(() => ({}))

function readWatermark(state: Record<string, number>, threadId: string) {
  return state[threadId] ?? state[BASELINE_KEY] ?? 0
}

export function recordThreadCompletion(threadId: string, at: number) {
  if (at > (useLiveCompletion.getState()[threadId] ?? 0))
    useLiveCompletion.setState({ [threadId]: at })
}

export function useUnreadCompletion(threadId: string, savedCompletion = 0) {
  const latest = useLiveCompletion((s) => Math.max(savedCompletion, s[threadId] ?? 0))
  return useReadThrough((s) => latest > readWatermark(s, threadId))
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
        latest > readWatermark(useReadThrough.getState(), threadId)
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
