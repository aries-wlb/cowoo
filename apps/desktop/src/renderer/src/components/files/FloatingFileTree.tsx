import { FolderTree, Pin, PinOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useWorkspaceStore } from '@/state/workspace-store'
import type { WorkspaceFileTab } from '@/state/workspace-tool-tabs'
import { useCurrentFileWorkspace } from './use-workspace-file-request'
import { WorkspaceFileTree } from './WorkspaceFileTree'

export function FloatingFileTree({ file }: { file?: WorkspaceFileTab }) {
  const { t } = useTranslation()
  const projectId = useWorkspaceStore((s) => s.activeProjectId)
  const threadId = useWorkspaceStore((s) => s.activeThreadId)
  const same = useCurrentFileWorkspace(file)
  const [mounted, setMounted] = useState(false)
  const [pinned, setPinned] = useState(
    () => localStorage.getItem('cowoo.fileTree.pinned') === 'true'
  )
  const [width, setWidth] = useState(() =>
    Math.max(144, Number(localStorage.getItem('cowoo.fileTree.width')) || 256)
  )
  const [open, setOpen] = useState(pinned)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const available = !!projectId && same && file?.workspacePath !== null
  const visible = available && open
  useEffect(() => {
    container.current
      ?.closest<HTMLElement>('aside')
      ?.style.setProperty('--file-tree-width', `${width}px`)
  }, [width])
  useEffect(() => {
    if (!visible || pinned) return
    const outside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [visible, pinned])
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
          aria-expanded={open}
          aria-controls="floating-file-tree"
          onClick={() => {
            setMounted(true)
            setOpen(!open)
          }}
        >
          <FolderTree />
        </Button>
      )}
      {(mounted || pinned) && projectId && (
        <nav
          id="floating-file-tree"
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
                setMounted(true)
                localStorage.setItem('cowoo.fileTree.pinned', String(!pinned))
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
