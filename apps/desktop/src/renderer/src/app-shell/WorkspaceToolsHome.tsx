import { engineDisplayName } from '@cowoo/shared'
import { normalizeBrowserUrl } from '@cowoo/shared'
import {
  ArrowRight,
  FileDiff,
  FolderTree,
  Globe,
  MessageSquare,
  Pencil,
  Plus,
  UserRoundPlus
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineIcon } from '@/components/agents/EngineLabel'
import { FLOATING_FILE_TREE_ID } from '@/components/files/FloatingFileTree'
import { FLOATING_CHANGES_ID } from '@/components/git-review/FloatingGitChanges'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useUiShellStore } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'

interface WorkspaceToolsHomeProps {
  readonly fileTreeOpen: boolean
  readonly changesOpen: boolean
  onOpenFiles(button: HTMLButtonElement): void
  onOpenChanges(button: HTMLButtonElement): void
}

export function WorkspaceToolsHome({
  fileTreeOpen,
  changesOpen,
  onOpenFiles,
  onOpenChanges
}: WorkspaceToolsHomeProps) {
  const { t } = useTranslation()
  const projectId = useWorkspaceStore((s) => s.activeProjectId)
  const threadId = useWorkspaceStore((s) => s.activeThreadId)
  const agents = useWorkspaceStore((s) =>
    projectId ? (s.agentsByProject[projectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
  )
  const { openBrowserTab, openCreateAgent, inspectAgent } = useUiShellStore.getState()
  const [urlInput, setUrlInput] = useState('')
  const [urlError, setUrlError] = useState(false)
  const actionClass =
    'h-20 min-w-0 flex-col items-start justify-between rounded-xl bg-muted/65 p-3 text-left text-xs leading-tight font-medium whitespace-normal hover:bg-accent'

  function handleOpenUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = normalizeBrowserUrl(urlInput)
    if (!normalized) {
      setUrlError(true)
      return
    }
    setUrlError(false)
    setUrlInput('')
    openBrowserTab(normalized)
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-5 pt-8">
      <form onSubmit={handleOpenUrl} className="space-y-1.5">
        <div className="flex h-9 items-center gap-2 rounded-full border border-border bg-muted/45 px-3 transition focus-within:border-ring focus-within:bg-background focus-within:ring-1 focus-within:ring-ring/30">
          <Globe className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={urlInput}
            placeholder={t('browser.homeAddressPlaceholder', 'Open a URL (https:// or localhost)')}
            aria-label={t('browser.homeAddressPlaceholder', 'Open a URL (https:// or localhost)')}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className="w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
            onChange={(event) => {
              setUrlInput(event.target.value)
              if (urlError) setUrlError(false)
            }}
          />
          <Button
            type="submit"
            variant="ghost"
            size="icon-xs"
            disabled={!urlInput.trim()}
            aria-label={t('browser.openUrl', 'Open URL')}
            className="shrink-0 rounded-full"
          >
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
        {urlError && (
          <p className="px-3 text-[11px] text-destructive">
            {t('browser.invalidUrl', 'Enter a valid http:// or https:// address.')}
          </p>
        )}
      </form>
      <div className="grid grid-cols-3 gap-2">
        <Button
          className={actionClass}
          variant="ghost"
          disabled={!threadId || !projectId}
          aria-controls={FLOATING_CHANGES_ID}
          aria-expanded={Boolean(threadId && projectId) && changesOpen}
          onClick={(event) => onOpenChanges(event.currentTarget)}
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
              const meta = [
                agent.engine.startsWith('custom:')
                  ? engineDisplayName(agent.engine)
                  : t(`engineNames.${agent.engine}`),
                agent.model,
                summary || null
              ]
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
                      <span
                        title={meta}
                        className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <EngineIcon engine={agent.engine} />
                        <span className="truncate">{meta}</span>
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
