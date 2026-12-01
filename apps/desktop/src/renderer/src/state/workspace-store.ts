import type { Agent, DaemonRuntimeInfo, EngineProbeStatus, Project, Thread } from '@cowoo/shared'
import { create } from 'zustand'

interface WorkspaceState {
  daemon: DaemonRuntimeInfo | null
  connectionError: string | null
  engines: EngineProbeStatus[]
  projects: Project[]
  activeProjectId: string | null
  agents: Agent[]
  threads: Thread[]
  activeThreadId: string | null
  diffDrawerOpen: boolean

  bootstrap(): Promise<void>
  selectProject(projectId: string): Promise<void>
  selectThread(threadId: string): void
  createProject(name: string, repoPaths: string[]): Promise<void>
  createThread(title?: string): Promise<void>
  toggleDiffDrawer(): void
}

async function daemonFetch<T>(daemon: DaemonRuntimeInfo, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`http://${daemon.host}:${daemon.port}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${daemon.token}`,
      ...init?.headers
    }
  })
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Daemon ${response.status}: ${text}`)
  }
  return (await response.json()) as T
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  daemon: null,
  connectionError: null,
  engines: [],
  projects: [],
  activeProjectId: null,
  agents: [],
  threads: [],
  activeThreadId: null,
  diffDrawerOpen: false,

  async bootstrap() {
    try {
      const bridge = window.cowooDesktop
      if (!bridge) {
        set({ connectionError: 'Electron preload bridge is unavailable.' })
        return
      }
      const daemon = await bridge.getDaemonConnection()
      set({ daemon, connectionError: null })

      const [enginesRes, projectsRes] = await Promise.all([
        daemonFetch<{ engines: EngineProbeStatus[] }>(daemon, '/api/engines'),
        daemonFetch<{ projects: Project[] }>(daemon, '/api/projects')
      ])

      const firstProjectId = projectsRes.projects[0]?.id ?? null
      set({
        engines: enginesRes.engines,
        projects: projectsRes.projects,
        activeProjectId: firstProjectId
      })

      if (firstProjectId) {
        await get().selectProject(firstProjectId)
      }
    } catch (error) {
      set({ connectionError: error instanceof Error ? error.message : String(error) })
    }
  },

  async selectProject(projectId: string) {
    const daemon = get().daemon
    if (!daemon) {
      return
    }
    set({ activeProjectId: projectId })
    const [agentsRes, threadsRes] = await Promise.all([
      daemonFetch<{ agents: Agent[] }>(daemon, `/api/projects/${projectId}/agents`),
      daemonFetch<{ threads: Thread[] }>(daemon, `/api/projects/${projectId}/threads`)
    ])
    set({
      agents: agentsRes.agents,
      threads: threadsRes.threads,
      activeThreadId: threadsRes.threads[0]?.id ?? null
    })
  },

  selectThread(threadId: string) {
    set({ activeThreadId: threadId })
  },

  async createProject(name: string, repoPaths: string[]) {
    const daemon = get().daemon
    if (!daemon) {
      return
    }
    const { project } = await daemonFetch<{ project: Project }>(daemon, '/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, repoPaths })
    })
    set((state) => ({ projects: [project, ...state.projects] }))
    await get().selectProject(project.id)
  },

  async createThread(title = 'New Thread') {
    const { daemon, activeProjectId } = get()
    if (!daemon || !activeProjectId) {
      return
    }
    const { thread } = await daemonFetch<{ thread: Thread }>(
      daemon,
      `/api/projects/${activeProjectId}/threads`,
      {
        method: 'POST',
        body: JSON.stringify({ title })
      }
    )
    set((state) => ({
      threads: [thread, ...state.threads],
      activeThreadId: thread.id
    }))
  },

  toggleDiffDrawer() {
    set((state) => ({ diffDrawerOpen: !state.diffDrawerOpen }))
  }
}))
