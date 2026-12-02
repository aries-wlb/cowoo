import { Download, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'

export function ImagePreviewer({
  url,
  name,
  width,
  height,
  close
}: {
  url: string
  name: string
  width: number
  height: number
  close: () => void
}) {
  const { t } = useTranslation()
  const [stage, setStage] = useState<HTMLDivElement | null>(null)
  const [area, setArea] = useState([0, 0])
  const [zoom, setZoom] = useState(1)
  const [angle, setAngle] = useState(0)
  useLayoutEffect(() => {
    if (!stage) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setArea([entry.contentRect.width, entry.contentRect.height])
    })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [stage])
  const frame = useRef<HTMLDivElement>(null)
  const anchor = useRef<{ x: number; y: number; clientX: number; clientY: number } | null>(null)
  useLayoutEffect(() => {
    if (!stage) return
    const pinch = (event: WheelEvent) => {
      if (!event.ctrlKey || !frame.current) return
      event.preventDefault()
      const rect = frame.current.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const { clientX, clientY } = event
      anchor.current = {
        x: (clientX - rect.left) / rect.width,
        y: (clientY - rect.top) / rect.height,
        clientX,
        clientY
      }
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? stage.clientHeight
            : 1
      setZoom((value) =>
        Math.min(16, Math.max(0.25, value * Math.exp((-event.deltaY * unit) / 100)))
      )
    }
    stage.addEventListener('wheel', pinch, { passive: false })
    return () => stage.removeEventListener('wheel', pinch)
  }, [stage])
  useLayoutEffect(() => {
    const point = anchor.current
    if (!point || !stage || !frame.current) return
    const rect = frame.current.getBoundingClientRect()
    stage.scrollLeft += rect.left + point.x * rect.width - point.clientX
    stage.scrollTop += rect.top + point.y * rect.height - point.clientY
    anchor.current = null
  }, [zoom, stage])
  const sideways = angle % 180 !== 0
  const w = sideways ? height : width,
    h = sideways ? width : height
  const scale = Math.min(1, (area[0] ?? 0) / w, (area[1] ?? 0) / h) * zoom
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent
        showClose={false}
        aria-describedby={undefined}
        className="flex h-[86dvh] w-[92vw] max-w-[1440px] flex-col gap-2 overflow-hidden p-3"
      >
        <div className="flex min-w-0 items-center gap-1">
          <DialogTitle className="min-w-0 flex-1 truncate">{name}</DialogTitle>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('files.zoomOut')}
            title={t('files.zoomOut')}
            disabled={zoom <= 0.25}
            onClick={() => setZoom(Math.max(0.25, zoom / 1.5))}
          >
            <ZoomOut />
          </Button>
          <span className="w-12 text-center text-xs tabular-nums">{Math.round(scale * 100)}%</span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('files.zoomIn')}
            title={t('files.zoomIn')}
            disabled={zoom >= 16}
            onClick={() => setZoom(Math.min(16, zoom * 1.5))}
          >
            <ZoomIn />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('files.rotate')}
            title={t('files.rotate')}
            onClick={() => setAngle((angle + 90) % 360)}
          >
            <RotateCw />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('files.download')}
            title={t('files.download')}
            onClick={() => {
              if (/^https?:/.test(url)) void window.cowooDesktop?.downloadImage(url)
              else {
                const a = document.createElement('a')
                a.href = url
                a.download = name
                a.click()
              }
            }}
          >
            <Download />
          </Button>
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('common.close')}
              title={t('common.close')}
            >
              <X />
            </Button>
          </DialogClose>
        </div>
        <div ref={setStage} className="min-h-0 flex-1 overflow-auto rounded-md bg-muted/40">
          <div className="grid min-h-full min-w-full w-max place-items-center">
            <div
              ref={frame}
              className="relative overflow-hidden"
              style={{ width: w * scale, height: h * scale }}
            >
              <img
                alt={name}
                src={url}
                className="absolute top-1/2 left-1/2 max-w-none"
                style={{
                  width: width * scale,
                  height: height * scale,
                  transform: `translate(-50%,-50%) rotate(${angle}deg)`
                }}
              />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
