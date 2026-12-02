import { FileDiff, FolderTree, MessageSquare, Pencil, Plus, UserRoundPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FLOATING_FILE_TREE_ID } from '@/components/files/FloatingFileTree'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'

interface WorkspaceToolsHomeProps {
  readonly fileTreeOpen: boolean
  onOpenFiles(button: HTMLButtonElement): void
}

export function WorkspaceToolsHome({ fileTreeOpen, onOpenFiles }: WorkspaceToolsHomeProps) {
  const { t } = useTranslation()
  const projectId = useWorkspaceStore((s) => s.activeProjectId)
  const threadId = useWorkspaceStore((s) => s.activeThreadId)
  const agents = useWorkspaceStore((s) =>
    projectId ? (s.agentsByProject[projectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
  )
  const { openTool, openCreateAgent, inspectAgent } = useUiShellStore.getState()
  const actionClass =
    'h-20 min-w-0 flex-col items-start justify-between rounded-xl bg-muted/65 px-2 py-3 text-left text-xs leading-tight font-medium whitespace-normal hover:bg-accent'
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-5 pt-8">
      <div className="grid grid-cols-3 gap-2">
        <Button
          className={actionClass}
          variant="ghost"
          disabled={!threadId || !projectId}
          onClick={() =>
            projectId && threadId && openTool({ kind: 'changes', projectId, threadId })
          }
        >
          <FileDiff />
          {t('diff.title')}
        </Button>
        <Button
          className={actionClass}
          variant="ghost"
          disabled={!projectId}
          aria-controls={FLOATING_FILE_TREE_ID}
          aria-expanded={Boolean(projectId) && fileTreeOpen}
          onClick={(event) => onOpenFiles(event.currentTarget)}
        >
          <FolderTree />
          {t('files.homeEntry', 'Files')}
        </Button>
        <Button
          className={actionClass}
          variant="ghost"
          disabled={!projectId}
          onClick={() => projectId && openCreateAgent(projectId)}
        >
          <UserRoundPlus />
          {t('sidebar.addAgent')}
        </Button>
      </div>
      <section>
        <h2 className="mb-2 text-xs font-medium text-muted-foreground">{t('sidebar.agents')}</h2>
        <div className="space-y-1">
          {agents
            .filter((agent) => agent.archivedAt == null)
            .map((agent) => {
              const summary = agent.scopeSummary.trim()
              const meta = [t(`engineNames.${agent.engine}`), agent.model, summary || null]
                .filter(Boolean)
                .join(' · ')
              return (
                <div
                  key={agent.id}
                  className="group flex h-12 w-full items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <AgentAvatar agent={agent} size="sm" />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-foreground">
                        {agent.name}
                      </span>
                      <span title={meta} className="truncate text-xs text-muted-foreground">
                        {meta}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('common.edit', 'Edit')}
                          onClick={() =>
                            projectId && inspectAgent({ projectId, agentId: agent.id })
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top">{t('common.edit', 'Edit')}</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('agent.directChat')}
                          onClick={() =>
                            projectId &&
                            void useWorkspaceStore.getState().openDirectChat(projectId, agent.id)
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <MessageSquare className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="top">{t('agent.directChat')}</TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              )
            })}
        </div>
        {!projectId && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => useUiShellStore.getState().openCreateProject()}
          >
            <Plus />
            {t('project.createTitle')}
          </Button>
        )}
      </section>
    </div>
  )
}
