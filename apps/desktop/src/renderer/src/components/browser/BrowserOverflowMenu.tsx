import type { BrowserDevicePreset } from '@cowoo/shared'
import { Check, ChevronRight, Ellipsis, Minus, Plus, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface BrowserOverflowMenuProps {
  readonly open: boolean
  readonly zoomFactor: number
  readonly devicePreset: BrowserDevicePreset
  onOpenChange(open: boolean): void
  onFindInPage(): void
  onPrint(): void
  onChangeZoom(next: number): void
  onSelectDevicePreset(preset: BrowserDevicePreset): void
  onCaptureScreenshot(): void
  onOpenImportCookies(): void
  onOpenDownloads(): void
  onOpenHistory(): void
  onOpenClearData(): void
  onOpenSettings(): void
}

const ZOOM_STEPS = [0.25, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3]

function stepZoom(current: number, direction: -1 | 1): number {
  if (direction === 1) {
    return ZOOM_STEPS.find((step) => step > current + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]!
  }
  return ZOOM_STEPS.toReversed().find((step) => step < current - 0.001) ?? ZOOM_STEPS[0]!
}

export function BrowserOverflowMenu({
  open,
  zoomFactor,
  devicePreset,
  onOpenChange,
  onFindInPage,
  onPrint,
  onChangeZoom,
  onSelectDevicePreset,
  onCaptureScreenshot,
  onOpenImportCookies,
  onOpenDownloads,
  onOpenHistory,
  onOpenClearData,
  onOpenSettings
}: BrowserOverflowMenuProps) {
  const { t } = useTranslation()
  const [deviceExpanded, setDeviceExpanded] = useState(false)
  const itemClass =
    'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] text-foreground transition hover:bg-accent'

  const runAndClose = (action: () => void) => {
    onOpenChange(false)
    action()
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next) setDeviceExpanded(false)
        onOpenChange(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('browser.moreActions', 'More actions')}
          title={t('browser.moreActions', 'More actions')}
          className="size-7 shrink-0 rounded-full border border-border bg-muted/35"
        >
          <Ellipsis className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-64 p-1.5">
        <button type="button" className={itemClass} onClick={() => runAndClose(onFindInPage)}>
          <span>{t('browser.findInPage', 'Find in page')}</span>
        </button>
        <button type="button" className={itemClass} onClick={() => runAndClose(onPrint)}>
          <span>{t('browser.print', 'Print')}</span>
        </button>

        <div className="my-1 border-t border-border" />

        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[13px]">
          <span>{t('browser.zoom', 'Zoom')}</span>
          <div className="flex items-center gap-1">
            <div className="flex items-center rounded-md border border-border bg-muted/40">
              <button
                type="button"
                aria-label={t('browser.zoomOut', 'Zoom out')}
                onClick={() => onChangeZoom(stepZoom(zoomFactor, -1))}
                className="inline-flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <Minus className="size-3" />
              </button>
              <span className="min-w-11 border-x border-border px-1.5 text-center text-xs tabular-nums">
                {Math.round(zoomFactor * 100)}%
              </span>
              <button
                type="button"
                aria-label={t('browser.zoomIn', 'Zoom in')}
                onClick={() => onChangeZoom(stepZoom(zoomFactor, 1))}
                className="inline-flex h-6 w-6 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <Plus className="size-3" />
              </button>
            </div>
            <button
              type="button"
              disabled={Math.abs(zoomFactor - 1) < 0.01}
              aria-label={t('browser.zoomReset', 'Reset zoom')}
              title={t('browser.zoomReset', 'Reset zoom')}
              onClick={() => onChangeZoom(1)}
              className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40"
            >
              <RotateCcw className="size-3" />
            </button>
          </div>
        </div>

        <button
          type="button"
          className={itemClass}
          onClick={() => setDeviceExpanded((prev) => !prev)}
        >
          <span>{t('browser.deviceToolbar', 'Device toolbar')}</span>
          <ChevronRight
            className={`size-3.5 text-muted-foreground transition ${deviceExpanded ? 'rotate-90' : ''}`}
          />
        </button>
        {deviceExpanded && (
          <div className="mb-1 ml-2 space-y-0.5 border-l border-border pl-2">
            {(
              [
                ['desktop', t('browser.deviceDesktop', 'Desktop')],
                ['mobile', t('browser.deviceMobile', 'Mobile (390×844)')],
                ['tablet', t('browser.deviceTablet', 'Tablet (768×1024)')]
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs text-foreground hover:bg-accent"
                onClick={() => runAndClose(() => onSelectDevicePreset(preset))}
              >
                <span>{label}</span>
                {devicePreset === preset && <Check className="size-3.5 text-brand-text" />}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className={itemClass}
          onClick={() => runAndClose(onCaptureScreenshot)}
        >
          <span>{t('browser.captureScreenshot', 'Capture screenshot')}</span>
        </button>

        <div className="my-1 border-t border-border" />

        <button
          type="button"
          className={itemClass}
          onClick={() => runAndClose(onOpenImportCookies)}
        >
          <span>{t('browser.importCookies', 'Import cookies...')}</span>
        </button>
        <button type="button" className={itemClass} onClick={() => runAndClose(onOpenDownloads)}>
          <span>{t('browser.downloads', 'Downloads')}</span>
        </button>
        <button type="button" className={itemClass} onClick={() => runAndClose(onOpenHistory)}>
          <span>{t('browser.history', 'History')}</span>
        </button>
        <button type="button" className={itemClass} onClick={() => runAndClose(onOpenClearData)}>
          <span>{t('browser.clearData', 'Clear browsing data')}</span>
        </button>

        <div className="my-1 border-t border-border" />

        <button type="button" className={itemClass} onClick={() => runAndClose(onOpenSettings)}>
          <span>{t('browser.browserSettings', 'Browser settings')}</span>
        </button>
      </PopoverContent>
    </Popover>
  )
}
