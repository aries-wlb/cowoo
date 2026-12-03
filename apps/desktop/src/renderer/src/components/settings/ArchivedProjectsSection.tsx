import type { Project } from '@cowoo/shared'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ProjectActionDialog } from '@/components/projects/ProjectActionDialog'
import { daemonFetch } from '@/lib/daemon-client'
import { changeProjectLifecycle } from '@/state/project-lifecycle'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SettingsSection, SettingsRow } from './SettingsGroup'

export function ArchivedProjectsSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const projects = useWorkspaceStore((s) => s.projects)
  const [state, setState] = useState<{ archived: Project[]; busy: boolean; failed: boolean }>({
    archived: [],
    busy: false,
    failed: false
  })
  const [deleting, setDeleting] = useState<Project | null>(null)
  const { archived, busy, failed } = state
  useEffect(() => {
    if (!daemon) return
    const request = new AbortController()
    setState((prev) => ({ ...prev, failed: false }))
    void daemonFetch<{ projects: Project[] }>(daemon, '/api/settings/archived-projects', {
      signal: request.signal
    })
      .then((r) => {
        if (!request.signal.aborted) setState((prev) => ({ ...prev, archived: r.projects }))
      })
      .catch(() => {
        if (!request.signal.aborted) setState((prev) => ({ ...prev, failed: true }))
      })
    return () => request.abort()
  }, [daemon, projects])
  async function restore(project: Project) {
    setState((prev) => ({ ...prev, busy: true, failed: false }))
    try {
      await changeProjectLifecycle(project.id, 'restore')
      setState((prev) => ({ ...prev, busy: false }))
    } catch {
      setState((prev) => ({ ...prev, busy: false, failed: true }))
    }
  }
  return (
    <SettingsSection title={t('project.archivedProjects')}>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          {t('project.actionError')}
        </p>
      )}
      {!failed && archived.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('project.archiveEmpty')}</p>
      )}
      {archived.map((project) => (
        <SettingsRow
          key={project.id}
          label={project.name}
          control={
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void restore(project)}
              >
                {t('project.restore')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => setDeleting(project)}
              >
                {t('project.delete')}
              </Button>
            </div>
          }
        />
      ))}
      {deleting && (
        <ProjectActionDialog project={deleting} action="delete" onClose={() => setDeleting(null)} />
      )}
    </SettingsSection>
  )
}
