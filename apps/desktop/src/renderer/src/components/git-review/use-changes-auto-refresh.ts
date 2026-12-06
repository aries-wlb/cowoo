import { useCallback, useEffect, useRef, type FocusEvent, type PointerEvent } from 'react'
import { useGitReviewStore } from '@/state/git-review-store'
import { useUiShellStore } from '@/state/ui-shell-store'

const AUTO_REFRESH_COOLDOWN_MS = 800

export function useChangesAutoRefresh({
  threadId,
  visible,
  threadStatus,
  workspaceMode,
  worktreeCount,
  activeDiffKey
}: {
  readonly threadId: string | null
  readonly visible: boolean
  readonly threadStatus?: string
  readonly workspaceMode?: string
  readonly worktreeCount?: number
  readonly activeDiffKey: string | null
}) {
  const rightSidebarOpen = useUiShellStore((s) => s.rightSidebarOpen)
  const hadFocusInsideRef = useRef(false)

  const softRefresh = useCallback(() => {
    if (!threadId) return
    void useGitReviewStore
      .getState()
      .refreshStatus(threadId, { minIntervalMs: AUTO_REFRESH_COOLDOWN_MS })
  }, [threadId])

  // Refresh when thread context, agent turn status, or worktree mount changes.
  useEffect(() => {
    if (!threadId) return
    void useGitReviewStore.getState().refreshStatus(threadId, { force: true })
  }, [threadId, threadStatus, workspaceMode, worktreeCount])

  // Refresh whenever the drawer re-appears, right sidebar re-opens, or user switches to a Diff tab.
  useEffect(() => {
    if (!threadId || !rightSidebarOpen) return
    if (visible || activeDiffKey) {
      softRefresh()
    }
  }, [threadId, rightSidebarOpen, visible, activeDiffKey, softRefresh])

  // Refresh when returning to the Cowoo window from an external editor/terminal.
  useEffect(() => {
    if (!threadId) return
    const handleWindowFocus = () => softRefresh()
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') softRefresh()
    }
    window.addEventListener('focus', handleWindowFocus)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('focus', handleWindowFocus)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [threadId, softRefresh])

  // Track focus leaving the drawer so clicking or tabbing back into a pinned drawer refreshes.
  const onDrawerFocusCapture = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const cameFromOutside =
        !event.relatedTarget || !event.currentTarget.contains(event.relatedTarget as Node)
      if (cameFromOutside && !hadFocusInsideRef.current) {
        softRefresh()
      }
      hadFocusInsideRef.current = true
    },
    [softRefresh]
  )

  const onDrawerBlurCapture = useCallback((event: FocusEvent<HTMLElement>) => {
    const stayingInside =
      event.relatedTarget !== null && event.currentTarget.contains(event.relatedTarget as Node)
    if (!stayingInside) {
      hadFocusInsideRef.current = false
    }
  }, [])

  const onDrawerPointerDownCapture = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const activeEl = document.activeElement
      const alreadyInside = activeEl !== null && event.currentTarget.contains(activeEl)
      if (!alreadyInside) {
        softRefresh()
      }
    },
    [softRefresh]
  )

  return { onDrawerFocusCapture, onDrawerBlurCapture, onDrawerPointerDownCapture }
}
