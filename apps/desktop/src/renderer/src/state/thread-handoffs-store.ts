import type { DaemonRuntimeInfo, HandoffEvent } from '@cowoo/shared'
import { create } from 'zustand'
import { daemonFetch } from '@/lib/daemon-client'

export const EMPTY_HANDOFFS: readonly HandoffEvent[] = []

function upsertHandoff(list: readonly HandoffEvent[], incoming: HandoffEvent): HandoffEvent[] {
  const index = list.findIndex((item) => item.id === incoming.id)
  if (index === -1) {
    return [...list, incoming]
  }
  return list.map((item, idx) => (idx === index ? incoming : item))
}

interface ThreadHandoffsState {
  handoffsByThread: Record<string, HandoffEvent[]>
  guardReasonByHandoff: Record<string, string>
  busyHandoffId: string | null

  loadHandoffs(daemon: DaemonRuntimeInfo, threadId: string): Promise<void>
  approveHandoff(daemon: DaemonRuntimeInfo, handoffId: string): Promise<void>
  cancelHandoff(daemon: DaemonRuntimeInfo, handoffId: string): Promise<void>
  applyHandoffUpdated(handoff: HandoffEvent, guardReason?: string): void
}

export const useThreadHandoffsStore = create<ThreadHandoffsState>((set) => ({
  handoffsByThread: {},
  guardReasonByHandoff: {},
  busyHandoffId: null,

  async loadHandoffs(daemon, threadId) {
    const res = await daemonFetch<{ handoffs: HandoffEvent[] }>(
      daemon,
      `/api/threads/${threadId}/handoffs`
    )
    set((state) => ({
      handoffsByThread: { ...state.handoffsByThread, [threadId]: res.handoffs }
    }))
  },

  async approveHandoff(daemon, handoffId) {
    set({ busyHandoffId: handoffId })
    try {
      const res = await daemonFetch<{ handoff: HandoffEvent }>(
        daemon,
        `/api/handoffs/${handoffId}/approve`,
        { method: 'POST' }
      )
      set((state) => {
        const list = state.handoffsByThread[res.handoff.threadId] ?? []
        return {
          busyHandoffId: null,
          handoffsByThread: {
            ...state.handoffsByThread,
            [res.handoff.threadId]: upsertHandoff(list, res.handoff)
          }
        }
      })
    } catch {
      set({ busyHandoffId: null })
    }
  },

  async cancelHandoff(daemon, handoffId) {
    set({ busyHandoffId: handoffId })
    try {
      const res = await daemonFetch<{ handoff: HandoffEvent }>(
        daemon,
        `/api/handoffs/${handoffId}/cancel`,
        { method: 'POST' }
      )
      set((state) => {
        const list = state.handoffsByThread[res.handoff.threadId] ?? []
        return {
          busyHandoffId: null,
          handoffsByThread: {
            ...state.handoffsByThread,
            [res.handoff.threadId]: upsertHandoff(list, res.handoff)
          }
        }
      })
    } catch {
      set({ busyHandoffId: null })
    }
  },

  applyHandoffUpdated(handoff, guardReason) {
    set((state) => {
      const list = state.handoffsByThread[handoff.threadId] ?? []
      const nextReasons = { ...state.guardReasonByHandoff }
      if (guardReason) {
        nextReasons[handoff.id] = guardReason
      } else if (handoff.status !== 'pending_confirm') {
        delete nextReasons[handoff.id]
      }
      return {
        handoffsByThread: {
          ...state.handoffsByThread,
          [handoff.threadId]: upsertHandoff(list, handoff)
        },
        guardReasonByHandoff: nextReasons
      }
    })
  }
}))
