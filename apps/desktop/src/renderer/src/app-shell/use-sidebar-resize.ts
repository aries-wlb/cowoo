import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'

const MIN_SIDEBAR_WIDTH = 220
const MAX_SIDEBAR_WIDTH = 380
const DEFAULT_SIDEBAR_WIDTH = 256

export function useSidebarResize(): {
  width: number
  isResizing: boolean
  startResize: (event: ReactMouseEvent<HTMLElement>) => void
} {
  const [width, setWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const [isResizing, setIsResizing] = useState(false)
  const resizingRef = useRef(false)

  useEffect(() => {
    const stopResize = () => {
      if (!resizingRef.current) {
        return
      }
      resizingRef.current = false
      setIsResizing(false)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    const handleMouseMove = (event: MouseEvent) => {
      if (!resizingRef.current) {
        return
      }
      event.preventDefault()
      setWidth(Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, event.clientX)))
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', stopResize)
    window.addEventListener('blur', stopResize)
    return () => {
      stopResize()
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', stopResize)
      window.removeEventListener('blur', stopResize)
    }
  }, [])

  const startResize = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault()
    window.getSelection()?.removeAllRanges()
    resizingRef.current = true
    setIsResizing(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  return { width, isResizing, startResize }
}
