import type {
  Agent,
  DaemonRuntimeInfo,
  EngineKind,
  Project,
  Thread,
  UpdateProjectInput,
  WorkspaceMode
} from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from './engine-settings-store'
import { useThreadMessagesStore } from './thread-messages-store'

export const EMPTY_AGENTS: readonly Agent[] = []
export const EMPTY_THREADS: readonly Thread[] = []

interface WorkspaceState {
  bootstrapped: boolean
  daemon: DaemonRuntimeInfo | null
  connectionError: string | null
  projects: Project[]
  expandedProjectIds: Set<string>
  activeProjectId: string | null
  agentsByProject: Record<string, Agent[]>
  threadsByProject: Record<string, Thread[]>
  activeThreadId: string | null

  bootstrap(): Promise<void>
  loadProjectChildren(projectId: string): Promise<void>
  toggleProject(projectId: string): Promise<void>
  selectThread(projectId: string, threadId: string): void
  createProject(
    name: string,
    repoPaths: string[],
    defaultWorkspaceMode?: WorkspaceMode
  ): Promise<Project | null>
  updateProject(projectId: string, input: UpdateProjectInput): Promise<Project | null>
  createThread(projectId: string, title?: string): Promise<Thread | null>
  createAgent(
    projectId: string,
    input: { name: string; engine: EngineKind; model?: string | null }
  ): Promise<Agent | null>
  updateAgentModel(agentId: string, projectId: string | null, model: string | null): Promise<void>
  upsertAgent(agent: Agent): void
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  bootstrapped: false,
  daemon: null,
  connectionError: null,
  projects: [],
  expandedProjectIds: new Set<string>(),
  activeProjectId: null,
  agentsByProject: {},
  threadsByProject: {},
  activeThreadId: null,

  async bootstrap() {
    try {
      const bridge = window.cowooDesktop
      if (!bridge) {
        set({ connectionError: 'Electron preload bridge is unavailable.' })
        return
      }
      const daemon = await bridge.getDaemonConnection()
      set({ daemon, connectionError: null })

      const [, projectsRes] = await Promise.all([
        useEngineSettingsStore.getState().loadFromDaemon(daemon),
        daemonFetch<{ projects: Project[] }>(daemon, '/api/projects')
      ])

      const firstProjectId = projectsRes.projects[0]?.id ?? null
      set({
        projects: projectsRes.projects,
        activeProjectId: firstProjectId,
        expandedProjectIds: firstProjectId ? new Set([firstProjectId]) : new Set()
      })

      if (firstProjectId) {
        await get().loadProjectChildren(firstProjectId)
        const firstThread = get().threadsByProject[firstProjectId]?.[0]?.id ?? null
        set({ activeThreadId: firstThread })
        if (firstThread) {
          await useThreadMessagesStore.getState().loadMessages(daemon, firstThread)
        }
      }
      set({ bootstrapped: true })
    } catch (error) {
      set({
        bootstrapped: true,
        connectionError: error instanceof Error ? error.message : String(error)
      })
    }
  },

  async loadProjectChildren(projectId) {
    const daemon = get().daemon
    if (!daemon) {
      return
    }
    const [agentsRes, threadsRes] = await Promise.all([
      daemonFetch<{ agents: Agent[] }>(daemon, `/api/projects/${projectId}/agents`),
      daemonFetch<{ threads: Thread[] }>(daemon, `/api/projects/${projectId}/threads`)
    ])
    set((state) => ({
      agentsByProject: { ...state.agentsByProject, [projectId]: agentsRes.agents },
      threadsByProject: { ...state.threadsByProject, [projectId]: threadsRes.threads }
    }))
  },

  async toggleProject(projectId) {
    const next = new Set(get().expandedProjectIds)
    const willExpand = !next.has(projectId)
    if (willExpand) {
      next.add(projectId)
    } else {
      next.delete(projectId)
    }
    set({ expandedProjectIds: next, activeProjectId: projectId })

    if (willExpand) {
      await get().loadProjectChildren(projectId)
    }
  },

  selectThread(projectId, threadId) {
    set({ activeProjectId: projectId, activeThreadId: threadId })
  },

  async createProject(name, repoPaths, defaultWorkspaceMode = 'local') {
    const daemon = get().daemon
    if (!daemon) {
      return null
    }
    const { project } = await daemonFetch<{ project: Project }>(daemon, '/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, repoPaths, defaultWorkspaceMode })
    })
    set((state) => {
      const expanded = new Set(state.expandedProjectIds)
      expanded.add(project.id)
      return {
        projects: [project, ...state.projects],
        activeProjectId: project.id,
        expandedProjectIds: expanded
      }
    })
    await get().loadProjectChildren(project.id)
    const firstThread = await get().createThread(project.id, 'General')
    if (firstThread) {
      set({ activeThreadId: firstThread.id })
    }
    return project
  },

  async updateProject(projectId, input) {
    const daemon = get().daemon
    if (!daemon) return null
    const { project } = await daemonFetch<{ project: Project }>(daemon, `/api/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(input)
    })
    set((state) => ({
      projects: state.projects.map((item) => (item.id === project.id ? project : item))
    }))
    return project
  },

  async createThread(projectId, title = 'New Thread') {
    const daemon = get().daemon
    if (!daemon) return null
    const { thread } = await daemonFetch<{ thread: Thread }>(daemon, `/api/projects/${projectId}/threads`, {
      method: 'POST',
      body: JSON.stringify({ title })
    })
    set((state) => {
      const expanded = new Set(state.expandedProjectIds)
      expanded.add(projectId)
      return {
        activeProjectId: projectId,
        activeThreadId: thread.id,
        expandedProjectIds: expanded,
        threadsByProject: {
          ...state.threadsByProject,
          [projectId]: [thread, ...(state.threadsByProject[projectId] ?? [])]
        }
      }
    })
    return thread
  },

  async createAgent(projectId, input) {
    const daemon = get().daemon
    if (!daemon) return null
    const { agent } = await daemonFetch<{ agent: Agent }>(daemon, `/api/projects/${projectId}/agents`, {
      method: 'POST',
      body: JSON.stringify({ name: input.name, engine: input.engine, model: input.model ?? null })
    })
    await get().loadProjectChildren(projectId)
    return agent
  },

  async updateAgentModel(agentId, projectId, model) {
    const daemon = get().daemon
    if (!daemon) return
    const { agent } = await daemonFetch<{ agent: Agent }>(daemon, `/api/agents/${agentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ model })
    })
    get().upsertAgent(agent)
    if (projectId && !agent.projectId) {
      await get().loadProjectChildren(projectId)
    }
  },

  upsertAgent(agent) {
    if (!agent.projectId) return
    const projectId = agent.projectId
    set((state) => {
      const existing = state.agentsByProject[projectId]
      if (!existing) return state
      const found = existing.some((item) => item.id === agent.id)
      const nextList = found
        ? existing.map((item) => (item.id === agent.id ? agent : item))
        : [...existing, agent]
      return { agentsByProject: { ...state.agentsByProject, [projectId]: nextList } }
    })
  }
}))
