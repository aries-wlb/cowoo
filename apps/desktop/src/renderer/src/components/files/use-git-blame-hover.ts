import { useCallback, useEffect, useRef, useState } from 'react'
import type { GitBlameHoverTarget } from './git-blame-extension'

const HOVER_OPEN_DELAY_MS = 320
const HOVER_CLOSE_DELAY_MS = 160
const HOVER_MOVE_THRESHOLD_PX = 4
const CLICK_SELECTION_WINDOW_MS = 120

export function useGitBlameHover() {
  const [hoverTarget, setHoverTarget] = useState<GitBlameHoverTarget | null>(null)
  const openTimer = useRef<number | null>(null)
  const hideTimer = useRef<number | null>(null)
  const shownLine = useRef<number | null>(null)
  const gate = useRef<{
    armed: boolean
    anchor: { x: number; y: number } | null
    clickedAt: number
  }>({ armed: false, anchor: null, clickedAt: 0 })

  const clearTimers = useCallback(() => {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current)
      openTimer.current = null
    }
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current)
      hideTimer.current = null
    }
  }, [])

  const resetOnPointerDown = useCallback(
    (point: { x: number; y: number }) => {
      clearTimers()
      shownLine.current = null
      gate.current = { armed: false, anchor: point, clickedAt: Date.now() }
      setHoverTarget(null)
    },
    [clearTimers]
  )

  const resetOnCursorChange = useCallback(() => {
    clearTimers()
    shownLine.current = null
    const fromClick = Date.now() - gate.current.clickedAt < CLICK_SELECTION_WINDOW_MS
    gate.current = {
      armed: false,
      anchor: fromClick ? gate.current.anchor : null,
      clickedAt: gate.current.clickedAt
    }
    setHoverTarget(null)
  }, [clearTimers])

  const dismissHover = useCallback(() => {
    clearTimers()
    shownLine.current = null
    gate.current = { armed: false, anchor: null, clickedAt: 0 }
    setHoverTarget(null)
  }, [clearTimers])

  const scheduleHideHover = useCallback(() => {
    clearTimers()
    hideTimer.current = window.setTimeout(() => {
      shownLine.current = null
      setHoverTarget(null)
    }, HOVER_CLOSE_DELAY_MS)
  }, [clearTimers])

  const handlePointerMove = useCallback(
    (target: GitBlameHoverTarget, point: { x: number; y: number }) => {
      if (target.commit.uncommitted) return
      const current = gate.current
      if (!current.armed) {
        if (!current.anchor) {
          current.anchor = point
          return
        }
        if (
          Math.hypot(point.x - current.anchor.x, point.y - current.anchor.y) <
          HOVER_MOVE_THRESHOLD_PX
        ) {
          return
        }
        current.armed = true
      }
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current)
        hideTimer.current = null
      }
      if (shownLine.current === target.lineNumber || openTimer.current !== null) return
      openTimer.current = window.setTimeout(() => {
        openTimer.current = null
        shownLine.current = target.lineNumber
        setHoverTarget(target)
      }, HOVER_OPEN_DELAY_MS)
    },
    []
  )

  useEffect(() => () => clearTimers(), [clearTimers])

  return {
    hoverTarget,
    clearTimers,
    dismissHover,
    resetOnPointerDown,
    resetOnCursorChange,
    scheduleHideHover,
    handlePointerMove
  }
}
