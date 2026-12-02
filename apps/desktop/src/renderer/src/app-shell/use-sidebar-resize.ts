import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'

const MIN_SIDEBAR_WIDTH = 220
const MAX_SIDEBAR_WIDTH = 380
const DEFAULT_SIDEBAR_WIDTH = 256

export function useSidebarResize(side: 'left' | 'right' = 'left') {
  const right = side === 'right'
  const [width, setWidth] = useState(() =>
    right ? Math.max(360, Math.round(window.innerWidth * 0.42)) : DEFAULT_SIDEBAR_WIDTH
  )
  const resize = useCallback(
    (requested: number) => {
      const min = right ? 280 : MIN_SIDEBAR_WIDTH
      setWidth(
        right ? Math.max(min, requested) : Math.min(MAX_SIDEBAR_WIDTH, Math.max(min, requested))
      )
    },
    [right]
  )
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
      resize(right ? window.innerWidth - event.clientX : event.clientX)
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
  }, [resize, right])

  const startResize = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault()
    window.getSelection()?.removeAllRanges()
    resizingRef.current = true
    setIsResizing(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  return { width, isResizing, startResize, resize }
}
