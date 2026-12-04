import { Download, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useAppUpdateStore } from '@/state/app-update-store'

export function SidebarUpdateBanner() {
  const { t } = useTranslation()
  const update = useAppUpdateStore((s) => s.update)
  const installUpdate = useAppUpdateStore((s) => s.installUpdate)

  if (!update.autoUpdate && update.phase === 'downloading') {
    const percent = update.downloadPercent ?? 0
    return (
      <div className="mb-1.5 space-y-1.5 rounded-lg border border-border bg-card px-2.5 py-2 text-xs">
        <div className="flex items-center justify-between gap-2 text-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium">
            <Download className="size-3.5 shrink-0 text-brand-text" />
            <span className="truncate">
              {t('updates.downloadingShort', {
                version: update.availableVersion ?? '',
                defaultValue: 'Updating to v{{version}}…'
              })}
            </span>
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">{percent}%</span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    )
  }

  if (update.phase === 'downloaded') {
    return (
      <Button
        variant={update.autoUpdate ? 'default' : 'outline'}
        size="sm"
        onClick={() => void installUpdate()}
        className="mb-1.5 w-full justify-start gap-2"
      >
        <RotateCw className="size-4" />
        <span className="relative top-px truncate">
          {t('updates.restartAndInstall', 'Restart & Update')}
        </span>
      </Button>
    )
  }

  return null
}
