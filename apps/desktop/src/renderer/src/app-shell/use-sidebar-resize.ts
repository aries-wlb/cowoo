import { useCallback, useEffect, useRef, useState } from 'react'

const MIN_SIDEBAR_WIDTH = 216
const MAX_SIDEBAR_WIDTH = 360
const DEFAULT_SIDEBAR_WIDTH = 256

export function useSidebarResize(): {
  width: number
  startResize: () => void
} {
  const [width, setWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const resizingRef = useRef(false)

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!resizingRef.current) {
        return
      }
      setWidth(Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, event.clientX)))
    }

    const handleMouseUp = () => {
      if (resizingRef.current) {
        resizingRef.current = false
        document.body.style.cursor = ''
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  const startResize = useCallback(() => {
    resizingRef.current = true
    document.body.style.cursor = 'col-resize'
  }, [])

  return { width, startResize }
}
