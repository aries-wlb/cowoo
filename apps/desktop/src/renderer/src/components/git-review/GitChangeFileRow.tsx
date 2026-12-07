import type { GitChangeSection, GitStatusFile } from '@cowoo/shared'
import { ArrowUpRight, Minus, Plus, Undo2 } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { fileTypeBadge, gitStatusLetter, gitStatusTextClass } from './git-change-tree'

export interface GitChangeRowHandlers {
  readonly activeKey: string | null
  readonly busy: boolean
  onSelectFile(file: GitStatusFile, pin: boolean): void
  onOpenSourceFile(file: GitStatusFile): void
  onStageFile(file: GitStatusFile): void
  onUnstageFile(file: GitStatusFile): void
  onDiscardFile(file: GitStatusFile): void
  onStagePaths?(paths: string[]): void
  onUnstagePaths?(paths: string[]): void
  onDiscardPaths?(label: string, paths: string[]): void
}

export const GitChangeFileRow = memo(function GitChangeFileRow({
  file,
  name,
  depth,
  showParent,
  activeKey,
  busy,
  onSelectFile,
  onOpenSourceFile,
  onStageFile,
  onUnstageFile,
  onDiscardFile
}: GitChangeRowHandlers & {
  readonly file: GitStatusFile
  readonly name: string
  readonly depth: number
  readonly showParent: boolean
}) {
  const { t } = useTranslation()
  const key = `${file.section}:${file.path}`
  const isActive = activeKey === key
  const badge = fileTypeBadge(file.path)
  const parentDir =
    showParent && file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : ''
  const section: GitChangeSection = file.section

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        aria-current={isActive || undefined}
        title={file.path}
        style={{ paddingLeft: `${depth * 11 + 14}px` }}
        onClick={(e) => onSelectFile(file, e.detail >= 2)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelectFile(file, false)
          }
        }}
        className={cn(
          'group flex h-[22px] w-full items-center justify-between gap-1 rounded-sm pr-1 text-[12px] outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring',
          isActive ? 'bg-brand-soft font-medium text-foreground' : 'text-foreground hover:bg-accent'
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              'w-3.5 shrink-0 text-center font-mono text-[9px] font-bold',
              badge.className
            )}
          >
            {badge.label}
          </span>
          <span className="truncate">{name}</span>
          {parentDir && (
            <span className="truncate text-[10.5px] text-muted-foreground">{parentDir}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-0.5">
          <span className="hidden items-center gap-0.5 group-hover:inline-flex group-focus-within:inline-flex">
            {file.status !== 'deleted' && (
              <button
                type="button"
                disabled={busy}
                title={t('diff.openSource', 'Open source file')}
                aria-label={t('diff.openSource', 'Open source file')}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenSourceFile(file)
                }}
                className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
              >
                <ArrowUpRight className="size-3" />
              </button>
            )}
            {section === 'unstaged' && (
              <button
                type="button"
                disabled={busy}
                title={t('diff.discardFile', 'Discard changes')}
                aria-label={t('diff.discardFile', 'Discard changes')}
                onClick={(e) => {
                  e.stopPropagation()
                  onDiscardFile(file)
                }}
                className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-destructive"
              >
                <Undo2 className="size-3" />
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              title={
                section === 'staged'
                  ? t('diff.unstageFile', 'Unstage file')
                  : t('diff.stageFile', 'Stage file')
              }
              aria-label={
                section === 'staged'
                  ? t('diff.unstageFile', 'Unstage file')
                  : t('diff.stageFile', 'Stage file')
              }
              onClick={(e) => {
                e.stopPropagation()
                if (section === 'staged') onUnstageFile(file)
                else onStageFile(file)
              }}
              className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
            >
              {section === 'staged' ? <Minus className="size-3" /> : <Plus className="size-3" />}
            </button>
          </span>
          <span
            className={cn(
              'w-3.5 text-center font-mono text-[10.5px] font-semibold',
              gitStatusTextClass(file.status)
            )}
          >
            {gitStatusLetter(file.status)}
          </span>
        </span>
      </div>
    </li>
  )
})
