import type { Project, WorktreeRef } from '@cowoo/shared'
import { Folder } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'

interface WorktreeRepoSelectorProps {
  readonly repos: Project['repos']
  readonly activeWorktrees: readonly WorktreeRef[]
  readonly selectedRepos: readonly string[]
  readonly busy: boolean
  readonly onToggleRepo: (repoName: string) => void
}

export function WorktreeRepoSelector({
  repos,
  activeWorktrees,
  selectedRepos,
  busy,
  onToggleRepo
}: WorktreeRepoSelectorProps) {
  const { t } = useTranslation()
  const gitRepos = repos.filter((repo) => repo.isGit)
  const mountedNames = new Set(activeWorktrees.map((wt) => wt.repoName))

  return (
    <div className="space-y-3">
      {activeWorktrees.length > 0 && (
        <div className="space-y-1.5 rounded-lg border border-border bg-secondary/40 p-2.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {t('worktree.activeMounts', 'Active Worktrees')}
          </div>
          {activeWorktrees.map((wt) => (
            <div key={wt.repoName} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="truncate font-medium text-foreground">{wt.repoName}</span>
              <span className="truncate font-mono text-[11px] text-muted-foreground">
                {wt.branch}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="text-[12px] font-medium text-foreground">
          {t('worktree.selectRepos', 'Git Repositories')}
        </div>
        {gitRepos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-[12px] text-muted-foreground">
            {t('worktree.noGitRepos', 'This project has no Git repositories to isolate.')}
          </p>
        ) : (
          <div className="max-h-40 space-y-1.5 overflow-y-auto">
            {repos.map((repo) => {
              const checked = selectedRepos.includes(repo.name)
              return (
                <label
                  key={repo.name}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[12px] transition',
                    repo.isGit
                      ? 'cursor-pointer border-border bg-background hover:bg-accent/50'
                      : 'cursor-not-allowed border-border/50 bg-secondary/30 opacity-60'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={!repo.isGit || busy}
                      checked={repo.isGit && checked}
                      onChange={() => onToggleRepo(repo.name)}
                      className="size-3.5 accent-brand"
                    />
                    <span className="truncate font-medium text-foreground">{repo.name}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                    {repo.isGit ? (
                      mountedNames.has(repo.name) ? (
                        t('worktree.mounted', 'Mounted')
                      ) : (
                        'Git'
                      )
                    ) : (
                      <>
                        <Folder className="size-3" />
                        {t('worktree.folderOnly', 'Folder')}
                      </>
                    )}
                  </span>
                </label>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
