import type { Thread } from '@cowoo/shared'
import type { StateCreator } from 'zustand'
import { composerDraftKey, writeComposerDraft } from './composer-drafts'
import { daemonFetch } from '@/lib/daemon-client'
import type { WorkspaceState } from './workspace-store'

type ThreadActions = Pick<
  WorkspaceState,
  'selectThread' | 'openDirectChat' | 'ensureDirectThread' | 'createThread' | 'updateThread'
>
export const createThreadActions: StateCreator<WorkspaceState, [], [], ThreadActions> = (
  set,
  get
) => ({
  selectThread(projectId, threadId) {
    set({ activeProjectId: projectId, activeThreadId: threadId, pendingDirectAgentId: null })
  },

  openDirectChat(projectId, agentId) {
    const thread = get().threadsByProject[projectId]?.find((item) => item.directAgentId === agentId)
    set({
      activeProjectId: projectId,
      activeThreadId: thread?.id ?? null,
      pendingDirectAgentId: thread ? null : agentId
    })
  },

  async ensureDirectThread(projectId, agentId) {
    const { daemon } = get()
    if (!daemon) throw new Error('Daemon unavailable')
    const { thread } = await daemonFetch<{ thread: Thread }>(
      daemon,
      `/api/projects/${projectId}/agents/${agentId}/direct-thread`,
      { method: 'POST' }
    )
    get().upsertThread(thread)
    if (get().activeProjectId === projectId && get().pendingDirectAgentId === agentId)
      get().selectThread(projectId, thread.id)
    return thread
  },

  async createThread(projectId, title, draft) {
    const daemon = get().daemon
    if (!daemon) return null
    const { thread } = await daemonFetch<{ thread: Thread }>(
      daemon,
      `/api/projects/${projectId}/threads`,
      {
        method: 'POST',
        body: JSON.stringify({ title })
      }
    )
    if (draft) writeComposerDraft(composerDraftKey(projectId, thread.id), draft)
    set((state) => ({
      activeProjectId: projectId,
      activeThreadId: thread.id,
      pendingDirectAgentId: null,
      expandedProjectIds: new Set([...state.expandedProjectIds, projectId]),
      threadsByProject: {
        ...state.threadsByProject,
        [projectId]: [thread, ...(state.threadsByProject[projectId] ?? [])]
      }
    }))
    return thread
  },

  async updateThread(threadId, patch) {
    const daemon = get().daemon
    if (!daemon) return null
    const { thread } = await daemonFetch<{ thread: Thread }>(daemon, `/api/threads/${threadId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    })
    get().upsertThread(thread)
    return thread
  }
})
