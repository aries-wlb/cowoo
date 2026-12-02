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
