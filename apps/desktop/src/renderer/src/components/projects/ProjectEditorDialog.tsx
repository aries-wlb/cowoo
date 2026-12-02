import {
  PROJECT_MANAGER_NAME,
  resolveUiLocale,
  type Project,
  type ProjectRepo,
  type WorkspaceMode
} from '@cowoo/shared'
import { Folder, GitBranch } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'
import { DaemonRequestError, daemonFetch } from '@/lib/daemon-client'
import { useUiShellStore, type ProjectEditorTarget } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { ProjectRepoList } from './ProjectRepoList'

function ProjectEditorBody({
  target,
  initialProject
}: {
  readonly target: ProjectEditorTarget
  readonly initialProject: Project | null
}) {
  const { t, i18n } = useTranslation()
  const closeProjectEditor = useUiShellStore((s) => s.closeProjectEditor)
  const createProject = useWorkspaceStore((s) => s.createProject)
  const updateProject = useWorkspaceStore((s) => s.updateProject)

  const [name, setName] = useState(initialProject?.name ?? '')
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(
    initialProject?.defaultWorkspaceMode ?? 'local'
  )
  const [repos, setRepos] = useState<ProjectRepo[]>(initialProject?.repos ?? [])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleAddFolders = async () => {
    const picked = (await window.cowooDesktop?.pickFolders()) ?? []
    if (picked.length === 0) {
      return
    }
    const existingSet = new Set(repos.map((r) => r.path))
    const mergedPaths = [...repos.map((r) => r.path), ...picked.filter((p) => !existingSet.has(p))]
    const daemon = useWorkspaceStore.getState().daemon
    if (!daemon) {
      return
    }
    try {
      setError(null)
      const res = await daemonFetch<{ repos: ProjectRepo[] }>(
        daemon,
        '/api/projects/inspect-paths',
        {
          method: 'POST',
          body: JSON.stringify({ paths: mergedPaths })
        }
      )
      setRepos(res.repos)
      if (!name.trim() && res.repos[0]) {
        setName(res.repos[0].name)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    if (!trimmedName || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const repoPaths = repos.map((item) => item.path)
      if (target.mode === 'create') {
        const intro = t(
          'project.managerIntro',
          'I’m {{manager}}, this project’s manager agent. Mention me in any project thread whenever you need help managing it.',
          { manager: `@${PROJECT_MANAGER_NAME}` }
        )
        await createProject({
          name: trimmedName,
          repoPaths,
          defaultWorkspaceMode: workspaceMode,
          onboarding: {
            language: resolveUiLocale('system', i18n.resolvedLanguage),
            emptyWelcome: `${intro} ${t('project.managerEmpty', 'What would you like to do first?')}`,
            reviewWelcome: `${intro} ${t('project.managerReview', 'I’ll review the linked folders and propose a starter team.')}`
          }
        })
      } else {
        await updateProject(target.projectId, {
          name: trimmedName,
          repoPaths,
          defaultWorkspaceMode: workspaceMode
        })
      }
      closeProjectEditor()
    } catch (err) {
      setError(
        err instanceof DaemonRequestError && err.status === 409
          ? t(
              'project.duplicate',
              'A project with this name and these linked folders already exists.'
            )
          : err instanceof Error
            ? err.message
            : String(err)
      )
    } finally {
      setSubmitting(false)
    }
  }

  const isEdit = target.mode === 'edit'

  return (
    <DialogContent
      className={cn(
        'w-[calc(100%-2rem)] max-h-[calc(100%-2rem)] overflow-y-auto',
        isEdit ? 'max-w-lg' : 'max-w-xl p-6'
      )}
    >
      <DialogHeader>
        <DialogTitle>
          {isEdit
            ? t('project.editTitle', 'Edit Project')
            : t('project.createTitle', 'Create Project')}
        </DialogTitle>
        <DialogDescription>
          {t(
            'project.editorDescription',
            'Configure the project name, default workspace mode, and linked local folders or Git repositories.'
          )}
        </DialogDescription>
      </DialogHeader>

      <div className="mt-5 space-y-5">
        <FormField label={t('project.nameLabel', 'Project Name')} htmlFor="project-name">
          <Input
            id="project-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('project.namePlaceholder', 'e.g. beasy, storefront, platform...')}
          />
        </FormField>

        <FormField label={t('project.modeLabel', 'Default Workspace Mode')}>
          <div className="grid grid-cols-2 gap-2.5">
            {(['local', 'worktree'] as const).map((mode) => {
              const selected = workspaceMode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWorkspaceMode(mode)}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-left transition',
                    selected
                      ? 'border-primary bg-brand-soft/60 text-foreground'
                      : 'border-border bg-card text-muted-foreground hover:bg-accent'
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold capitalize text-foreground">
                    {mode === 'worktree' ? (
                      <GitBranch className="size-3.5 text-brand-text" />
                    ) : (
                      <Folder className="size-3.5 text-brand-text" />
                    )}
                    {mode === 'local'
                      ? t('project.modeLocal', 'Local')
                      : t('project.modeWorktree', 'Worktree')}
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                    {mode === 'local'
                      ? t('project.modeLocalDesc', 'Agents work directly in your linked folders.')
                      : t('project.modeWorktreeDesc', 'Isolate Git repos in per-thread worktrees.')}
                  </p>
                </button>
              )
            })}
          </div>
        </FormField>

        <ProjectRepoList
          repos={repos}
          onAddFolders={() => void handleAddFolders()}
          onRemoveRepo={(p) => setRepos((prev) => prev.filter((item) => item.path !== p))}
        />

        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={closeProjectEditor}>
          {t('common.cancel', 'Cancel')}
        </Button>
        <Button disabled={submitting || !name.trim()} onClick={() => void handleSubmit()}>
          {isEdit ? t('common.save', 'Save') : t('project.createButton', 'Done')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function ProjectEditorDialog() {
  const target = useUiShellStore((s) => s.projectEditor)
  const closeProjectEditor = useUiShellStore((s) => s.closeProjectEditor)
  const existingProject = useWorkspaceStore((s) =>
    target?.mode === 'edit' ? (s.projects.find((p) => p.id === target.projectId) ?? null) : null
  )

  if (!target) {
    return null
  }

  const key = target.mode === 'edit' ? `edit-${target.projectId}` : 'create'

  return (
    <Dialog open onOpenChange={(open) => !open && closeProjectEditor()}>
      <ProjectEditorBody key={key} target={target} initialProject={existingProject} />
    </Dialog>
  )
}
