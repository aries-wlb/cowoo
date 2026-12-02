import { readAvatarAppearance, type Agent, type EngineKind } from '@cowoo/shared'
import { useEffect, useRef, useState } from 'react'
import { daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { toolTabId } from '@/state/workspace-tool-tabs'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
interface ProfileMemory {
  agent: Agent
  identityMd: string
  memoryIndexMd: string
  topics: string[]
}

export function useAgentProfile(projectId: string, agentId?: string, excerpt?: string) {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const original = useWorkspaceStore((s) =>
    s.agentsByProject[projectId]?.find((a) => a.id === agentId)
  )
  const engines = useEngineSettingsStore((s) => s.engines)
  const settings = useEngineSettingsStore((s) => s.engineSettings)
  const enabled = engines.filter((e) => e.available && settings[e.engine].enabled)
  const [name, setName] = useState(original?.name ?? '')
  const [avatar, setAvatar] = useState(() => readAvatarAppearance(original?.config.avatar))
  const [engine, setEngine] = useState<EngineKind | undefined>(original?.engine)
  const selectedEngine = engine ?? enabled[0]?.engine
  const options = engines.filter((e) => enabled.includes(e) || e.engine === original?.engine)
  const [model, setModel] = useState<string | null>(original?.model ?? null)
  const catalog = useEngineSettingsStore((s) =>
    selectedEngine ? s.modelCatalogs[selectedEngine] : undefined
  )
  const [identity, setIdentity] = useState('')
  const [memory, setMemory] = useState('')
  const [topics, setTopics] = useState<string[]>([])
  const [scope, setScope] = useState('')
  const [ready, setReady] = useState(!agentId)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const baseline = useRef<ProfileMemory | null>(null)
  const savedId = useRef(agentId)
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
  const close = () =>
    useUiShellStore.getState().closeTool(toolTabId({ kind: 'profile', projectId, agentId }))
  async function save() {
    if (!daemon || !ready || !selectedEngine || saving) return
    setSaving(true)
    setError('')
    try {
      const workspace = useWorkspaceStore.getState()
      const fields = { name: name.trim(), avatar, engine: selectedEngine, model }
      const agent = savedId.current
        ? (
            await daemonFetch<{ agent: Agent }>(daemon, `/api/agents/${savedId.current}`, {
              method: 'PATCH',
              body: JSON.stringify(fields)
            })
          ).agent
        : await workspace.createAgent(projectId, fields)
      if (!agent) throw new Error('Agent unavailable')
      savedId.current = agent.id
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
      if (!agent.projectId) await workspace.loadProjectChildren(projectId)
      if (!agentId) workspace.openDirectChat(projectId, agent.id)
      close()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }
  function appendExcerpt(field: 'identity' | 'memory') {
    if (!excerpt) return
    const add = field === 'identity' ? setIdentity : setMemory
    add((text) => [text, excerpt].filter(Boolean).join('\n\n'))
    useUiShellStore.getState().inspectAgent({ projectId, agentId: agentId! })
  }
  return {
    original,
    name,
    setName,
    avatar,
    setAvatar,
    selectedEngine,
    setEngine,
    options,
    model,
    setModel,
    catalog,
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
    save,
    appendExcerpt
  }
}
