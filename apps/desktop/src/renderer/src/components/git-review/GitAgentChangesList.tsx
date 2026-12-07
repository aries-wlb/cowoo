import type { GitStatusFile, RepoGitStatus } from '@cowoo/shared'
import { ChevronRight, FileCode2, Minus, Plus, Undo2, User } from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import { groupChangesByAgent, type AgentChangeGroup } from './git-agent-groups'
import { gitStatusLetter, gitStatusTextClass } from './git-change-tree'

export const GitAgentChangesList = memo(function GitAgentChangesList({
  repos,
  activeFileKey,
  busy,
  onSelectFile,
  onOpenSourceFile,
  onStageFile,
  onUnstageFile,
  onDiscardFile
}: {
  readonly repos: readonly RepoGitStatus[]
  readonly activeFileKey: string | null
  readonly busy: boolean
  onSelectFile(repo: RepoGitStatus, file: GitStatusFile, pin: boolean): void
  onOpenSourceFile(repo: RepoGitStatus, file: GitStatusFile): void
  onStageFile(repoId: string, file: GitStatusFile): void
  onUnstageFile(repoId: string, file: GitStatusFile): void
  onDiscardFile(repoId: string, file: GitStatusFile): void
}) {
  const groups = useMemo(() => groupChangesByAgent(repos), [repos])

  return (
    <div className="space-y-1.5">
      {groups.map((group) => (
        <AgentGroupBlock
          key={group.key}
          group={group}
          activeFileKey={activeFileKey}
          busy={busy}
          onSelectFile={onSelectFile}
          onOpenSourceFile={onOpenSourceFile}
          onStageFile={onStageFile}
          onUnstageFile={onUnstageFile}
          onDiscardFile={onDiscardFile}
        />
      ))}
    </div>
  )
})

function AgentGroupBlock({
  group,
  activeFileKey,
  busy,
  onSelectFile,
  onOpenSourceFile,
  onStageFile,
  onUnstageFile,
  onDiscardFile
}: {
  readonly group: AgentChangeGroup
  readonly activeFileKey: string | null
  readonly busy: boolean
  onSelectFile(repo: RepoGitStatus, file: GitStatusFile, pin: boolean): void
  onOpenSourceFile(repo: RepoGitStatus, file: GitStatusFile): void
  onStageFile(repoId: string, file: GitStatusFile): void
  onUnstageFile(repoId: string, file: GitStatusFile): void
  onDiscardFile(repoId: string, file: GitStatusFile): void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(true)
  const title =
    group.kind === 'agent'
      ? `@${group.label}`
      : group.kind === 'human'
        ? t('diff.agentGroupHuman', 'Manual edits')
        : t('diff.agentGroupUnattributed', 'Local / Unattributed')

  return (
    <div className="rounded-md border border-border/70 bg-muted/20">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex h-7 w-full items-center justify-between gap-1.5 px-1.5 text-left text-[11.5px] font-semibold text-foreground hover:bg-accent/70"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <ChevronRight
            className={cn(
              'size-3 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-90'
            )}
          />
          <span
            className={cn(
              'inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold',
              group.kind === 'agent'
                ? 'bg-brand-soft text-brand-text'
                : 'bg-muted text-muted-foreground'
            )}
          >
            {group.kind === 'agent' ? (
              group.label.slice(0, 1).toUpperCase()
            ) : (
              <User className="size-2.5" />
            )}
          </span>
          <span className="truncate">{title}</span>
        </span>
        <span className="shrink-0 font-mono text-[10.5px] font-normal tabular-nums text-muted-foreground">
          {group.entries.length}
        </span>
      </button>

      {open && (
        <ul className="space-y-px px-1 pb-1">
          {group.entries.map(({ repo, file, attribution, sharedFile }) => {
            const key = `${repo.repoId}:${file.section}:${file.path}`
            const isActive = activeFileKey === key
            const name = file.path.split('/').pop() ?? file.path
            const originLabel = attribution
              ? attribution.isDirectThread
                ? t('diff.originDirect', 'Direct chat')
                : (attribution.threadTitle ?? t('diff.originThread', 'Thread'))
              : null
            return (
              <li
                key={`${group.key}:${key}`}
                className={cn(
                  'group flex items-center justify-between gap-1 rounded-sm px-1.5 py-1 text-[11.5px] hover:bg-accent',
                  isActive && 'bg-brand-soft text-brand-text'
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(repo, file, false)}
                  onDoubleClick={() => onSelectFile(repo, file, true)}
                  title={`${repo.repoName}/${file.path}`}
                  className="flex min-w-0 flex-1 flex-col text-left"
                >
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="truncate font-medium text-foreground">{name}</span>
                    {sharedFile && (
                      <span className="shrink-0 rounded bg-brand-soft px-1 text-[9.5px] text-brand-text">
                        {t('diff.sharedEditBadge', 'Shared')}
                      </span>
                    )}
                    {file.section === 'staged' && (
                      <span className="shrink-0 rounded bg-emerald-500/15 px-1 text-[9.5px] text-emerald-600 dark:text-emerald-400">
                        {t('diff.sectionStaged', 'Staged')}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    {originLabel && <span className="truncate">{originLabel}</span>}
                    <span className="truncate opacity-70">{repo.repoName}</span>
                  </span>
                </button>

                <span className="flex shrink-0 items-center gap-0.5">
                  <span className="hidden items-center gap-0.5 group-hover:inline-flex">
                    <button
                      type="button"
                      disabled={busy}
                      title={t('diff.openSource', 'Open source file')}
                      onClick={() => onOpenSourceFile(repo, file)}
                      className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
                    >
                      <FileCode2 className="size-3" />
                    </button>
                    {file.section === 'unstaged' && (
                      <button
                        type="button"
                        disabled={busy}
                        title={t('diff.discardFile', 'Discard changes')}
                        onClick={() => onDiscardFile(repo.repoId, file)}
                        className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-destructive"
                      >
                        <Undo2 className="size-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      title={
                        file.section === 'staged'
                          ? t('diff.unstageFile', 'Unstage file')
                          : t('diff.stageFile', 'Stage file')
                      }
                      onClick={() =>
                        file.section === 'staged'
                          ? onUnstageFile(repo.repoId, file)
                          : onStageFile(repo.repoId, file)
                      }
                      className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
                    >
                      {file.section === 'staged' ? (
                        <Minus className="size-3" />
                      ) : (
                        <Plus className="size-3" />
                      )}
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
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
