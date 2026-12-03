import {
  readAvatarAppearance,
  type Agent,
  type EngineKind,
  type TurnReasoning
} from '@cowoo/shared'
import { useEffect, useRef, useState } from 'react'
import { DaemonRequestError, daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { modelReasoningControl } from './model-reasoning'
interface ProfileMemory {
  agent: Agent
  identityMd: string
  memoryIndexMd: string
  topics: string[]
}

export function useAgentProfile(projectId: string, agentId?: string) {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const original = useWorkspaceStore((s) =>
    s.agentsByProject[projectId]?.find((a) => a.id === agentId)
  )
  const managerId = useWorkspaceStore(
    (s) => s.projects.find((p) => p.id === projectId)?.managerAgentId
  )
  const isManager = Boolean(agentId && managerId === agentId)
  const [assignManager, setAssignManager] = useState(false)
  const engines = useEngineSettingsStore((s) => s.engines)
  const settings = useEngineSettingsStore((s) => s.engineSettings)
  const enabled = engines.filter((e) => e.available && settings[e.engine]?.enabled)
  const [name, setName] = useState(original?.name ?? '')
  const [avatar, setAvatar] = useState(() => readAvatarAppearance(original?.config.avatar))
  const [engine, setEngine] = useState<EngineKind | undefined>(original?.engine)
  const options = engines.filter((e) => enabled.includes(e) || e.engine === original?.engine)
  const selectedEngine = engine
    ? options.find((option) => option.engine === engine)?.engine
    : enabled[0]?.engine
  const [model, setModel] = useState<string | null>(original?.model ?? null)
  const [reasoning, setReasoning] = useState<TurnReasoning | null>(original?.reasoning ?? null)
  const catalog = useEngineSettingsStore((s) =>
    selectedEngine ? s.modelCatalogs[selectedEngine] : undefined
  )
  const [identity, setIdentity] = useState('')
  const [memory, setMemory] = useState('')
  const [topics, setTopics] = useState<string[]>([])
  const [scope, setScope] = useState('')
  const [ready, setReady] = useState(!agentId)
  const [saving, setSaving] = useState(false)
  const [archiveError, setArchiveError] = useState<'busy' | 'failed' | null>(null)
  const [error, setError] = useState('')
  const baseline = useRef<ProfileMemory | null>(null)
  useEffect(() => {
    if (!daemon || !agentId) return
    let active = true
    void daemonFetch<ProfileMemory>(daemon, `/api/agents/${agentId}/memory`)
      .then((data) => {
        if (!active) return
        baseline.current = data
        setName(data.agent.name)
        setAvatar(readAvatarAppearance(data.agent.config.avatar))
        setEngine(data.agent.engine)
        setModel(data.agent.model)
        setReasoning(data.agent.reasoning ?? null)
        setIdentity(data.identityMd)
        setMemory(data.memoryIndexMd)
        setTopics(data.topics)
        setScope(data.agent.scopeSummary)
        setReady(true)
      })
      .catch((e) => {
        if (active) setError(String(e))
      })
    return () => {
      active = false
    }
  }, [daemon, agentId])
  const close = useUiShellStore((s) => s.closeAgentEditor)
  async function save(welcomeMessage: string) {
    if (!daemon || !ready || saving || !selectedEngine) return
    setSaving(true)
    setError('')
    setArchiveError(null)
    try {
      const workspace = useWorkspaceStore.getState()
      const fields = { name: name.trim(), avatar, engine: selectedEngine, model, reasoning }
      if (!agentId) {
        const { thread } = await workspace.createAgent(projectId, { ...fields, welcomeMessage })
        workspace.selectThread(projectId, thread.id)
        close()
        return
      }
      const { agent } = await daemonFetch<{ agent: Agent }>(daemon, `/api/agents/${agentId}`, {
        method: 'PATCH',
        body: JSON.stringify(fields)
      })
      workspace.upsertAgent(agent)
      const before = baseline.current
      const patch = {
        ...(identity !== (before?.identityMd ?? '') && { identityMd: identity }),
        ...(memory !== (before?.memoryIndexMd ?? '') && { memoryIndexMd: memory }),
        ...(scope !== (before?.agent.scopeSummary ?? '') && { scopeSummary: scope })
      }
      if (Object.keys(patch).length) {
        const data = await daemonFetch<ProfileMemory>(daemon, `/api/agents/${agent.id}/memory`, {
          method: 'PUT',
          body: JSON.stringify(patch)
        })
        baseline.current = data
        setTopics(data.topics)
        workspace.upsertAgent(data.agent)
      }
      if (assignManager && !isManager)
        await workspace.updateProject(projectId, { managerAgentId: agent.id })
      if (!agent.projectId) await workspace.loadProjectChildren(projectId)
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }
  async function archive() {
    if (!agentId || saving) return
    setSaving(true)
    setError('')
    setArchiveError(null)
    try {
      await useWorkspaceStore.getState().setAgentArchived(agentId, true)
      close()
    } catch (failure) {
      setArchiveError(
        failure instanceof DaemonRequestError && failure.status === 409 ? 'busy' : 'failed'
      )
    } finally {
      setSaving(false)
    }
  }

  const effectiveCatalog =
    catalog && selectedEngine
      ? {
          ...catalog,
          defaultModel: settings[selectedEngine]?.defaultModel ?? catalog.defaultModel
        }
      : catalog
  return {
    original,
    isManager,
    assignManager,
    setAssignManager,
    archive,
    archiveError,
    name,
    setName,
    avatar,
    setAvatar,
    selectedEngine,
    selectEngine: (next: EngineKind) => {
      setEngine(next)
      setModel(null)
      setReasoning(null)
    },
    options,
    model,
    selectModel: (value: string | null) => {
      setEngine(selectedEngine)
      setModel(value)
      setReasoning(null)
    },
    modelReasoning: modelReasoningControl(
      selectedEngine,
      model,
      effectiveCatalog,
      reasoning,
      [selectedEngine ? settings[selectedEngine]?.defaultReasoning : undefined],
      setReasoning
    ),
    catalog: effectiveCatalog,
    identity,
    setIdentity,
    memory,
    setMemory,
    topics,
    scope,
    setScope,
    ready,
    saving,
    error,
    close,
    save
  }
}
