import type {
  Agent,
  DaemonRuntimeInfo,
  CreateAgentInput,
  Project,
  Thread,
  ThreadStatus,
  UpdateProjectInput,
  UpdateThreadInput,
  WorkspaceMode
} from '@cowoo/shared'
import { create } from 'zustand'
import { createThreadActions } from './workspace-thread-actions'
import { daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from './engine-settings-store'
import { useThreadMessagesStore } from './thread-messages-store'
import { patchThreadStatusInRecord, upsertById } from './workspace-store-helpers'

export const EMPTY_AGENTS: readonly Agent[] = []
export const EMPTY_THREADS: readonly Thread[] = []

export interface WorkspaceState {
  bootstrapped: boolean
  daemon: DaemonRuntimeInfo | null
  connectionError: string | null
  projects: Project[]
  expandedProjectIds: Set<string>
  activeProjectId: string | null
  agentsByProject: Record<string, Agent[]>
  threadsByProject: Record<string, Thread[]>
  pendingDirectAgentId: string | null
  openDirectChat(projectId: string, agentId: string): void
  ensureDirectThread(projectId: string, agentId: string): Promise<Thread>
  activeThreadId: string | null

  bootstrap(): Promise<void>
  loadProjectChildren(projectId: string): Promise<void>
  toggleProject(projectId: string): Promise<void>
  selectThread(projectId: string, threadId: string): void
  createProject(name: string, repoPaths: string[], mode?: WorkspaceMode): Promise<Project | null>
  updateProject(projectId: string, input: UpdateProjectInput): Promise<Project | null>
  createThread(projectId: string, title?: string, draft?: string): Promise<Thread | null>
  deleteThread(thread: Thread): Promise<void>
  removeThread(projectId: string, threadId: string): void
  updateThread(threadId: string, patch: UpdateThreadInput): Promise<Thread | null>
  createAgent(
    projectId: string,
    input: Pick<CreateAgentInput, 'name' | 'engine' | 'avatar'> & { model?: string | null }
  ): Promise<Agent | null>
  updateAgentModel(agentId: string, projectId: string | null, model: string | null): Promise<void>
  upsertAgent(agent: Agent): void
  upsertThread(thread: Thread): void
  updateThreadStatus(threadId: string, status: ThreadStatus): void
}

export const useWorkspaceStore = create<WorkspaceState>((set, get, api) => ({
  ...createThreadActions(set, get, api),
  bootstrapped: false,
  daemon: null,
  connectionError: null,
  projects: [],
  expandedProjectIds: new Set<string>(),
  activeProjectId: null,
  agentsByProject: {},
  threadsByProject: {},
  pendingDirectAgentId: null,
  activeThreadId: null,

  async bootstrap() {
    try {
      const bridge = window.cowooDesktop
      if (!bridge) {
        set({ bootstrapped: true, connectionError: 'Electron preload bridge is unavailable.' })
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
    if (!daemon) return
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
    if (willExpand) next.add(projectId)
    else next.delete(projectId)
    const switchingProject = get().activeProjectId !== projectId
    const cachedThreads = get().threadsByProject[projectId]
    const firstCachedThread =
      cachedThreads?.find((t) => !t.directAgentId)?.id ?? cachedThreads?.[0]?.id ?? null
    set({
      expandedProjectIds: next,
      activeProjectId: projectId,
      ...(switchingProject ? { activeThreadId: firstCachedThread, pendingDirectAgentId: null } : {})
    })
    if (willExpand) {
      await get().loadProjectChildren(projectId)
      if (
        switchingProject &&
        get().activeProjectId === projectId &&
        !get().activeThreadId &&
        !get().pendingDirectAgentId
      ) {
        const loadedThreads = get().threadsByProject[projectId] ?? EMPTY_THREADS
        const firstLoaded =
          loadedThreads.find((t) => !t.directAgentId)?.id ?? loadedThreads[0]?.id ?? null
        if (firstLoaded) {
          set({ activeThreadId: firstLoaded })
        }
      }
    }
  },

  async createProject(name, repoPaths, defaultWorkspaceMode = 'local') {
    const daemon = get().daemon
    if (!daemon) return null
    const { project } = await daemonFetch<{ project: Project }>(daemon, '/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, repoPaths, defaultWorkspaceMode })
    })
    set((state) => ({
      projects: [project, ...state.projects],
      activeProjectId: project.id,
      expandedProjectIds: new Set([...state.expandedProjectIds, project.id])
    }))
    await get().loadProjectChildren(project.id)
    await get().createThread(project.id)
    return project
  },

  async updateProject(projectId, input) {
    const daemon = get().daemon
    if (!daemon) return null
    const { project } = await daemonFetch<{ project: Project }>(
      daemon,
      `/api/projects/${projectId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input)
      }
    )
    set((state) => ({
      projects: state.projects.map((item) => (item.id === project.id ? project : item))
    }))
    return project
  },

  async createAgent(projectId, input) {
    const daemon = get().daemon
    if (!daemon) return null
    const { agent } = await daemonFetch<{ agent: Agent }>(
      daemon,
      `/api/projects/${projectId}/agents`,
      {
        method: 'POST',
        body: JSON.stringify(input)
      }
    )
    get().upsertAgent(agent)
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
    if (projectId && !agent.projectId) await get().loadProjectChildren(projectId)
  },

  upsertAgent(agent) {
    if (!agent.projectId) return
    const projectId = agent.projectId
    set((state) => {
      const existing = state.agentsByProject[projectId]
      return existing
        ? {
            agentsByProject: { ...state.agentsByProject, [projectId]: upsertById(existing, agent) }
          }
        : state
    })
  },

  upsertThread(thread) {
    set((state) => {
      const existing = state.threadsByProject[thread.projectId]
      return existing
        ? {
            threadsByProject: {
              ...state.threadsByProject,
              [thread.projectId]: upsertById(existing, thread, true)
            }
          }
        : state
    })
  },

  updateThreadStatus(threadId, status) {
    set((state) => {
      const next = patchThreadStatusInRecord(state.threadsByProject, threadId, status)
      return next ? { threadsByProject: next } : state
    })
  }
}))
