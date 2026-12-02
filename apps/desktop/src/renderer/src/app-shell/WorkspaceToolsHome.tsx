import { FileDiff, FolderTree, Plus, UserRoundPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FLOATING_FILE_TREE_ID } from '@/components/files/FloatingFileTree'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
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
        <h2 className="mb-2 px-2 text-xs font-medium text-muted-foreground">
          {t('sidebar.agents')}
        </h2>
        {agents
          .filter((agent) => agent.archivedAt == null)
          .map((agent) => (
            <Button
              key={agent.id}
              variant="ghost"
              className="h-12 w-full justify-start gap-3 rounded-lg px-2 text-left"
              onClick={() => projectId && inspectAgent({ projectId, agentId: agent.id })}
            >
              <AgentAvatar agent={agent} size="sm" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm">{agent.name}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {t(`engineNames.${agent.engine}`)}
                  {agent.model && ` · ${agent.model}`}
                </span>
              </span>
            </Button>
          ))}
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
