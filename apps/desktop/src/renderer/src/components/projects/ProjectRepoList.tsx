import type { ProjectRepo } from '@cowoo/shared'
import { Folder, FolderPlus, GitBranch, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'

interface ProjectRepoListProps {
  readonly repos: readonly ProjectRepo[]
  onAddFolders(): void
  onRemoveRepo(path: string): void
}

export function ProjectRepoList({ repos, onAddFolders, onRemoveRepo }: ProjectRepoListProps) {
  const { t } = useTranslation()

  return (
    <FormField
      label={t('project.foldersLabel', 'Linked Folders & Git Repositories')}
      action={
        <Button variant="secondary" size="xs" onClick={onAddFolders}>
          <FolderPlus className="size-3.5" />
          {t('project.addFolders', 'Add Folders')}
        </Button>
      }
    >
      {repos.length === 0 ? (
        <button
          type="button"
          onClick={onAddFolders}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-6 text-xs text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
        >
          <FolderPlus className="size-4 text-brand-text" />
          <span>
            {t('project.emptyFolders', 'Link local folders or Git repositories (optional)')}
          </span>
        </button>
      ) : (
        <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
          {repos.map((repo) => (
            <li
              key={repo.path}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                {repo.isGit ? (
                  <GitBranch className="size-3.5 shrink-0 text-status-ready" />
                ) : (
                  <Folder className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-medium text-foreground">
                      {repo.name}
                    </span>
                    <Badge variant={repo.isGit ? 'brand' : 'neutral'}>
                      {repo.isGit ? 'Git' : 'Folder'}
                    </Badge>
                  </div>
                  <div className="select-text truncate font-mono text-[11px] text-muted-foreground">
                    {repo.path}
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onRemoveRepo(repo.path)}
                aria-label={t('project.removeFolder', 'Remove folder')}
              >
                <X className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </FormField>
  )
}
