import type { Agent } from '@cowoo/shared'
import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { triggerAgentLearn } from '@/lib/agent-learn-runner'
import { daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useUiShellStore, type InspectedAgentRef } from '@/state/ui-shell-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'
import { ModelSelect } from './ModelSelect'

interface AgentMemoryPayload {
  agent: Agent
  identityMd: string
  memoryIndexMd: string
  topics: string[]
}

function AgentInspectorBody({ target }: { readonly target: InspectedAgentRef }) {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const agents = useWorkspaceStore((s) =>
    target.projectId ? (s.agentsByProject[target.projectId] ?? EMPTY_AGENTS) : EMPTY_AGENTS
  )
  const agent = agents.find((item) => item.id === target.agentId) ?? null
  const catalog = useEngineSettingsStore((s) => (agent ? s.modelCatalogs[agent.engine] : undefined))
  const updateAgentModel = useWorkspaceStore((s) => s.updateAgentModel)
  const loadProjectChildren = useWorkspaceStore((s) => s.loadProjectChildren)
  const closeAgentInspector = useUiShellStore((s) => s.closeAgentInspector)

  const [scopeSummary, setScopeSummary] = useState('')
  const [identityMd, setIdentityMd] = useState('')
  const [memoryIndexMd, setMemoryIndexMd] = useState('')
  const [selectedModel, setSelectedModel] = useState<string | null>(agent?.model ?? null)
  const [topics, setTopics] = useState<string[]>([])
  const [learnFocus, setLearnFocus] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!agent || !daemon) {
      return
    }
    setSelectedModel(agent.model)
    let cancelled = false
    void daemonFetch<AgentMemoryPayload>(daemon, `/api/agents/${agent.id}/memory`).then((data) => {
      if (cancelled) {
        return
      }
      setScopeSummary(data.agent.scopeSummary)
      setIdentityMd(data.identityMd)
      setMemoryIndexMd(data.memoryIndexMd)
      setSelectedModel(data.agent.model)
      setTopics(data.topics)
    })
    return () => {
      cancelled = true
    }
  }, [agent, daemon])

  if (!agent) {
    return null
  }

  const handleSave = async () => {
    if (!daemon) {
      return
    }
    setSaving(true)
    try {
      if (selectedModel !== agent.model) {
        await updateAgentModel(agent.id, agent.projectId, selectedModel)
      }
      await daemonFetch<AgentMemoryPayload>(daemon, `/api/agents/${agent.id}/memory`, {
        method: 'PUT',
        body: JSON.stringify({ scopeSummary, identityMd, memoryIndexMd })
      })
      if (agent.projectId) {
        await loadProjectChildren(agent.projectId)
      }
      closeAgentInspector()
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogContent className="max-w-xl">
      <DialogHeader>
        <div className="flex items-center gap-2.5">
          <AgentAvatar agent={agent} size="md" />
          <div>
            <div className="flex items-center gap-2">
              <DialogTitle>{agent.name}</DialogTitle>
              <Badge variant="neutral">{agent.engine}</Badge>
              <Badge variant="outline">{agent.transport}</Badge>
            </div>
            <DialogDescription>
              {t('agent.inspectorSubtitle', 'Inspect or edit this role identity and Markdown memory.')}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="mt-4 max-h-[60vh] space-y-3.5 overflow-y-auto pr-1">
        <div className="space-y-1">
          <span className="text-xs font-medium text-foreground">{t('agent.modelLabel', 'Model')}</span>
          <ModelSelect value={selectedModel} catalog={catalog} onChange={setSelectedModel} />
        </div>

        <div className="space-y-1">
          <label htmlFor="inspect-scope" className="text-xs font-medium text-foreground">
            {t('agent.scopeSummary', 'Roster Scope Summary')}
          </label>
          <Input
            id="inspect-scope"
            value={scopeSummary}
            onChange={(event) => setScopeSummary(event.target.value)}
            placeholder="1-line summary visible to teammates..."
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="inspect-identity" className="text-xs font-medium text-foreground">
            identity.md
          </label>
          <textarea
            id="inspect-identity"
            rows={4}
            value={identityMd}
            onChange={(event) => setIdentityMd(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="inspect-memory" className="text-xs font-medium text-foreground">
            memory/MEMORY.md
          </label>
          <textarea
            id="inspect-memory"
            rows={5}
            value={memoryIndexMd}
            onChange={(event) => setMemoryIndexMd(event.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {topics.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {topics.map((topic) => (
                <Badge key={topic} variant="neutral">
                  {topic}.md
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <div className="text-xs font-medium text-foreground">
            {t('agent.runLearnTitle', 'Trigger /learn Refresh')}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Input
              value={learnFocus}
              onChange={(event) => setLearnFocus(event.target.value)}
              placeholder={t('agent.learnRefreshPlaceholder', 'Focus area for /learn...')}
            />
            <Button
              variant="secondary"
              size="default"
              onClick={() => {
                const targetProjectId = agent.projectId ?? target.projectId
                if (targetProjectId) {
                  void triggerAgentLearn(targetProjectId, agent, learnFocus)
                }
                closeAgentInspector()
              }}
            >
              <Sparkles className="size-3.5" />
              /learn
            </Button>
          </div>
        </div>
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={closeAgentInspector}>
          {t('common.cancel', 'Cancel')}
        </Button>
        <Button disabled={saving} onClick={() => void handleSave()}>
          {t('common.save', 'Save')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function AgentInspectorDialog() {
  const target = useUiShellStore((s) => s.inspectedAgentRef)
  const closeAgentInspector = useUiShellStore((s) => s.closeAgentInspector)

  if (!target) {
    return null
  }

  return (
    <Dialog open onOpenChange={(open) => !open && closeAgentInspector()}>
      <AgentInspectorBody target={target} />
    </Dialog>
  )
}
