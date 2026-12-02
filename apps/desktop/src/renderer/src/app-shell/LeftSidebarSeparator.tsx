import type { MouseEventHandler } from 'react'
import { useTranslation } from 'react-i18next'

export function LeftSidebarSeparator({
  width,
  resize,
  startResize
}: {
  width: number
  resize(width: number): void
  startResize: MouseEventHandler<HTMLElement>
}) {
  const { t } = useTranslation()
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={t('sidebar.resizeLeft')}
      aria-orientation="vertical"
      aria-valuemin={220}
      aria-valuemax={380}
      aria-valuenow={width}
      onMouseDown={startResize}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        resize(width + (event.key === 'ArrowRight' ? 16 : -16))
      }}
      className="titlebar-no-drag absolute inset-y-0 right-0 z-20 w-1 cursor-col-resize focus-visible:bg-brand-soft"
    />
  )
}
