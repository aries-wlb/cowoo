import type { DaemonRuntimeInfo, InteractionResponseInput, PendingInteraction } from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export const EMPTY_INTERACTIONS: readonly PendingInteraction[] = []

interface ThreadInteractionsState {
  interactionsByThread: Record<string, PendingInteraction[]>
  busyRequestId: string | null

  loadInteractions(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  addInteraction(interaction: PendingInteraction): void
  removeInteraction(threadId: string, requestId: string): void
  respond(
    daemon: DaemonRuntimeInfo,
    interaction: PendingInteraction,
    response: InteractionResponseInput
  ): Promise<void>
}

export const useThreadInteractionsStore = create<ThreadInteractionsState>((set, get) => ({
  interactionsByThread: {},
  busyRequestId: null,

  async loadInteractions(daemon, threadId) {
    const before = get().interactionsByThread[threadId]
    try {
      const { interactions } = await daemonFetch<{ interactions: PendingInteraction[] }>(
        daemon,
        `/api/threads/${threadId}/interactions`
      )
      set((state) =>
        state.interactionsByThread[threadId] === before
          ? {
              interactionsByThread: { ...state.interactionsByThread, [threadId]: interactions }
            }
          : state
      )
    } catch {
      return
    }
  },

  addInteraction(interaction) {
    set((state) => {
      const existing = state.interactionsByThread[interaction.threadId] ?? []
      if (existing.some((item) => item.requestId === interaction.requestId)) {
        return state
      }
      return {
        interactionsByThread: {
          ...state.interactionsByThread,
          [interaction.threadId]: [...existing, interaction]
        }
      }
    })
  },

  removeInteraction(threadId, requestId) {
    set((state) => {
      const existing = state.interactionsByThread[threadId]
      const next = (existing ?? []).filter((item) => item.requestId !== requestId)
      return {
        interactionsByThread: { ...state.interactionsByThread, [threadId]: next }
      }
    })
  },

  async respond(daemon, interaction, response) {
    set({ busyRequestId: interaction.requestId })
    try {
      await daemonFetch<{ ok: boolean }>(
        daemon,
        `/api/interactions/${interaction.requestId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify(response)
        }
      )
      set((state) => {
        const existing = state.interactionsByThread[interaction.threadId] ?? []
        return {
          interactionsByThread: {
            ...state.interactionsByThread,
            [interaction.threadId]: existing.filter(
              (item) => item.requestId !== interaction.requestId
            )
          }
        }
      })
    } finally {
      set({ busyRequestId: null })
    }
  }
}))
