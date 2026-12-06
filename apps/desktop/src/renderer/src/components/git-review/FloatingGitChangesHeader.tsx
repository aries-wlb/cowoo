import { List, ListTree, Pin, PinOff, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'

export function FloatingGitChangesHeader({
  hasStatus,
  totalFiles,
  repoCount,
  treeMode,
  loading,
  pinned,
  canPin,
  onToggleTreeMode,
  onRefresh,
  onTogglePin
}: {
  readonly hasStatus: boolean
  readonly totalFiles: number
  readonly repoCount: number
  readonly treeMode: boolean
  readonly loading: boolean
  readonly pinned: boolean
  readonly canPin: boolean
  onToggleTreeMode(): void
  onRefresh(): void
  onTogglePin(): void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex h-[30px] shrink-0 items-center justify-between border-b border-border px-2 text-xs text-muted-foreground">
      <span className="truncate font-medium text-foreground">
        {t('diff.title', 'Changes')}
        {hasStatus && (
          <span className="ml-1 font-normal text-muted-foreground">
            ({totalFiles}
            {repoCount > 1
              ? ` · ${t('diff.repoCount', { count: repoCount, defaultValue: '{{count}} repos' })}`
              : ''}
            )
          </span>
        )}
      </span>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          size="icon-xs"
          variant="ghost"
          title={treeMode ? t('diff.viewFlat', 'View as list') : t('diff.viewTree', 'View as tree')}
          aria-label={
            treeMode ? t('diff.viewFlat', 'View as list') : t('diff.viewTree', 'View as tree')
          }
          onClick={onToggleTreeMode}
        >
          {treeMode ? <List className="size-3.5" /> : <ListTree className="size-3.5" />}
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          disabled={loading}
          title={t('diff.refresh', 'Refresh diff')}
          aria-label={t('diff.refresh', 'Refresh diff')}
          onClick={onRefresh}
        >
          <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          disabled={!canPin && !pinned}
          title={
            !canPin && !pinned
              ? t('diff.pinNeedsWider', 'Widen sidebar to pin changes')
              : t(pinned ? 'diff.unpin' : 'diff.pin', pinned ? 'Unpin changes' : 'Pin changes')
          }
          aria-label={
            !canPin && !pinned
              ? t('diff.pinNeedsWider', 'Widen sidebar to pin changes')
              : t(pinned ? 'diff.unpin' : 'diff.pin', pinned ? 'Unpin changes' : 'Pin changes')
          }
          aria-pressed={pinned}
          onClick={onTogglePin}
        >
          {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
        </Button>
      </div>
    </div>
  )
}
