import type { Project } from '@cowoo/shared'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle
} from '@/components/ui/dialog'
import { DaemonRequestError } from '@/lib/daemon-client'
import { changeProjectLifecycle } from '@/state/project-lifecycle'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export type ProjectAction = 'rename' | 'archive' | 'delete'
export function ProjectActionDialog({
  project,
  action,
  onClose
}: {
  project: Project
  action: ProjectAction
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(project.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = t(`project.${action}`)
  async function submit() {
    if (action !== 'rename') {
      const dirty = Object.values(useUiShellStore.getState().sessions).some((session) =>
        session.toolTabs.some(
          (tab) => tab.kind === 'file' && tab.projectId === project.id && tab.dirty
        )
      )
      if (dirty && !window.confirm(t('project.discardDrafts'))) return
    }
    setBusy(true)
    try {
      if (action === 'rename')
        await useWorkspaceStore.getState().updateProject(project.id, { name: name.trim() })
      else await changeProjectLifecycle(project.id, action)
      onClose()
    } catch (e) {
      setError(
        e instanceof DaemonRequestError && e.status === 409
          ? t('project.busy')
          : t('project.actionError')
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent className="max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) void submit()
          }}
        >
          <DialogTitle>{title}</DialogTitle>
          {action === 'rename' ? (
            <>
              <DialogDescription className="sr-only">{title}</DialogDescription>
              <Input
                className="mt-3"
                aria-label={title}
                value={name}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
              />
            </>
          ) : (
            <DialogDescription className="mt-3">
              {t(action === 'archive' ? 'project.archiveHint' : 'project.deleteHint', {
                name: project.name
              })}
            </DialogDescription>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="ghost"
              disabled={busy}
              autoFocus={action === 'delete'}
              onClick={onClose}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant={action === 'delete' ? 'destructive' : 'default'}
              disabled={busy || (action === 'rename' && !name.trim())}
            >
              {action === 'rename' ? t('common.save') : title}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
