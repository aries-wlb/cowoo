import { engineDisplayName } from '@cowoo/shared'
import type { Agent } from '@cowoo/shared'
import { Archive, RefreshCw } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle
} from '@/components/ui/dialog'
import { daemonFetch } from '@/lib/daemon-client'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SettingsSection } from './SettingsGroup'

const GLOBAL_TAB = 'global'
const tabClass =
  'max-w-44 shrink-0 truncate rounded-lg px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground data-[state=active]:bg-brand-soft data-[state=active]:font-semibold data-[state=active]:text-brand-text'

export function ArchivedAgentsSettingsSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((state) => state.daemon)
  const projects = useWorkspaceStore((state) => state.projects)
  const [tab, setTab] = useState(GLOBAL_TAB)
  const [agents, setAgents] = useState<Agent[]>([])
  const [selected, setSelected] = useState<Agent | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const activeTab = projects.some((project) => project.id === tab) ? tab : GLOBAL_TAB
  const visibleAgents = agents.filter((agent) =>
    activeTab === GLOBAL_TAB ? agent.scope === 'global' : agent.projectId === activeTab
  )

  useEffect(() => {
    if (!daemon) return
    const request = new AbortController()
    setLoading(true)
    setError('')
    void daemonFetch<{ agents: Agent[] }>(daemon, '/api/settings/archived-agents', {
      signal: request.signal
    })
      .then((result) => {
        if (!request.signal.aborted) setAgents(result.agents)
      })
      .catch(() => {
        if (!request.signal.aborted)
          setError(t('settings.archivedAgentsLoadError', 'Could not load archived agents.'))
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false)
      })
    return () => request.abort()
  }, [daemon, refresh, t])

  async function restore(agent: Agent) {
    setBusy(true)
    setDetailError('')
    try {
      await useWorkspaceStore.getState().setAgentArchived(agent.id, false)
      setAgents((previous) => previous.filter((item) => item.id !== agent.id))
      setSelected(null)
    } catch {
      setDetailError(t('agent.restoreError', 'Could not restore this agent.'))
    } finally {
      setBusy(false)
    }
  }

  async function openHistory(agent: Agent) {
    if (!agent.projectId) return
    setBusy(true)
    setDetailError('')
    try {
      const workspace = useWorkspaceStore.getState()
      await workspace.loadProjectChildren(agent.projectId)
      const thread = useWorkspaceStore
        .getState()
        .threadsByProject[agent.projectId]?.find((item) => item.directAgentId === agent.id)
      if (!thread) {
        setDetailError(t('agent.noDirectHistory', 'This agent has no direct chat history.'))
        return
      }
      workspace.selectThread(agent.projectId, thread.id)
      useUiShellStore.getState().closeSettings()
    } catch {
      setDetailError(t('agent.historyLoadError', 'Could not load direct chat history.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsSection
      title={t('settings.archivedAgents', 'Archived Agents')}
      headerAction={
        <Button
          variant="secondary"
          size="sm"
          disabled={loading || busy}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <RefreshCw className="size-3.5" />
          {t('settings.refreshClis', 'Refresh')}
        </Button>
      }
    >
      <Tabs.Root value={activeTab} onValueChange={setTab} className="space-y-4">
        <Tabs.List
          aria-label={t('settings.archivedAgentScopes', 'Archived agent scope')}
          className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]"
        >
          <Tabs.Trigger value={GLOBAL_TAB} className={tabClass}>
            {t('settings.skillsGlobalTab', 'Global')}
          </Tabs.Trigger>
          {projects.map((project) => (
            <Tabs.Trigger key={project.id} value={project.id} className={tabClass}>
              {project.name}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content key={activeTab} value={activeTab}>
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
            >
              {error}
            </p>
          ) : loading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t('files.loading', 'Loading…')}
            </p>
          ) : visibleAgents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-6 py-12">
              <Archive className="size-6 text-muted-foreground" />
              <p className="text-sm">{t('settings.archivedAgentsEmpty', 'No archived agents')}</p>
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {visibleAgents.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/40 focus-visible:bg-muted/40"
                  onClick={() => {
                    setDetailError('')
                    setSelected(agent)
                  }}
                >
                  <AgentAvatar agent={agent} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{agent.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {agent.scopeSummary ||
                        (agent.engine.startsWith('custom:')
                          ? engineDisplayName(agent.engine)
                          : t(`engineNames.${agent.engine}`))}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>

      {selected && (
        <Dialog open onOpenChange={(open) => !open && !busy && setSelected(null)}>
          <DialogContent showClose={!busy}>
            <div className="flex items-center gap-3 pr-8">
              <AgentAvatar agent={selected} />
              <div className="min-w-0">
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>{t('agent.archived', 'Archived')}</DialogDescription>
              </div>
            </div>
            {selected.scopeSummary && <p className="mt-3 text-sm">{selected.scopeSummary}</p>}
            {detailError && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {detailError}
              </p>
            )}
            <DialogFooter>
              {selected.projectId && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void openHistory(selected)}
                >
                  {t('agent.viewDirectHistory', 'View direct chat')}
                </Button>
              )}
              <Button disabled={busy || loading} onClick={() => void restore(selected)}>
                {t('agent.restore', 'Restore Agent')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </SettingsSection>
  )
}
