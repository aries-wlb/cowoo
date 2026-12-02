import { FolderTree, Pin, PinOff } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useWorkspaceStore } from '@/state/workspace-store'
import type { WorkspaceFileTab } from '@/state/workspace-tool-tabs'
import { useCurrentFileWorkspace } from './use-workspace-file-request'
import { WorkspaceFileTree } from './WorkspaceFileTree'

export const FLOATING_FILE_TREE_ID = 'floating-file-tree'
export const FILE_TREE_PINNED_KEY = 'cowoo.fileTree.pinned'

interface FloatingFileTreeProps {
  file?: WorkspaceFileTab
  open: boolean | null
  onOpenChange(open: boolean): void
  opener: RefObject<HTMLButtonElement | null>
}

export function FloatingFileTree({ file, open, onOpenChange, opener }: FloatingFileTreeProps) {
  const { t } = useTranslation()
  const projectId = useWorkspaceStore((s) => s.activeProjectId)
  const threadId = useWorkspaceStore((s) => s.activeThreadId)
  const same = useCurrentFileWorkspace(file)
  const [pinned, setPinned] = useState(() => localStorage.getItem(FILE_TREE_PINNED_KEY) === 'true')
  const [width, setWidth] = useState(() =>
    Math.max(144, Number(localStorage.getItem('cowoo.fileTree.width')) || 256)
  )
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const available = !!projectId && same && file?.workspacePath !== null
  const visible = available && open === true
  useEffect(() => {
    container.current
      ?.closest<HTMLElement>('aside')
      ?.style.setProperty('--file-tree-width', `${width}px`)
  }, [width])
  useEffect(() => {
    if (!visible || pinned) return
    const outside = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (
        container.current?.contains(target) ||
        target.closest(`[aria-controls="${FLOATING_FILE_TREE_ID}"]`)
      )
        return
      onOpenChange(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onOpenChange(false)
        const returnTarget = opener.current
        if (returnTarget?.getClientRects().length) returnTarget.focus()
        else trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [visible, pinned, onOpenChange, opener])
  function resize(requested: number) {
    const max = (container.current?.closest('aside')?.clientWidth ?? 400) * 0.65
    setWidth(Math.max(144, Math.min(max, requested)))
  }
  return (
    <div ref={container} className="titlebar-no-drag flex shrink-0 items-center">
      {available && (
        <Button
          ref={trigger}
          size="icon-sm"
          variant="ghost"
          title={t('files.tree')}
          aria-label={t('files.tree')}
          aria-expanded={visible}
          aria-controls={FLOATING_FILE_TREE_ID}
          onClick={(event) => {
            opener.current = event.currentTarget
            onOpenChange(!visible)
          }}
        >
          <FolderTree />
        </Button>
      )}
      {(open !== null || pinned) && projectId && (
        <nav
          id={FLOATING_FILE_TREE_ID}
          inert={!visible}
          aria-hidden={!visible}
          data-pinned={pinned}
          data-open={visible}
          aria-label={t('files.tree')}
          className="workspace-file-drawer absolute top-10 left-2 bottom-2 z-30 flex flex-col rounded-lg border border-border bg-background shadow-lg"
        >
          <div className="flex items-center justify-between px-2 py-1 text-xs text-muted-foreground">
            <span>{t('files.tree')}</span>
            <Button
              size="icon-xs"
              variant="ghost"
              title={t(pinned ? 'files.unpin' : 'files.pin')}
              aria-label={t(pinned ? 'files.unpin' : 'files.pin')}
              aria-pressed={pinned}
              onClick={() => {
                setPinned(!pinned)
                localStorage.setItem(FILE_TREE_PINNED_KEY, String(!pinned))
              }}
            >
              {pinned ? <PinOff /> : <Pin />}
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-1.5 pb-1.5">
            <WorkspaceFileTree
              expandRoot
              key={`${projectId}/${threadId}`}
              projectId={projectId}
              threadId={threadId}
              selected={same ? (file?.workspacePath ?? undefined) : undefined}
            />
          </div>
          <div
            role="separator"
            aria-label={t('files.resizeTree')}
            aria-orientation="vertical"
            aria-valuemin={144}
            aria-valuenow={width}
            tabIndex={0}
            className="absolute inset-y-0 right-0 w-1.5 touch-none cursor-col-resize hover:bg-brand-soft"
            onPointerDown={(e) => {
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                resize(e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left)
            }}
            onLostPointerCapture={() => localStorage.setItem('cowoo.fileTree.width', String(width))}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                resize(width + (e.key === 'ArrowRight' ? 16 : -16))
              }
            }}
            onBlur={() => localStorage.setItem('cowoo.fileTree.width', String(width))}
          />
        </nav>
      )}
    </div>
  )
}
