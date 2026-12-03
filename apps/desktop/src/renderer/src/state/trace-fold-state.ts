import { create } from 'zustand'

const MAX_TRACKED_KEYS = 500

function addBounded(set: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(set)
  next.delete(key)
  next.add(key)
  if (next.size > MAX_TRACKED_KEYS) {
    const oldest = next.values().next().value
    if (oldest !== undefined) next.delete(oldest)
  }
  return next
}

function toggleKey(set: ReadonlySet<string>, key: string): Set<string> {
  if (!set.has(key)) return addBounded(set, key)
  const next = new Set(set)
  next.delete(key)
  return next
}

export function toolOutputFoldKey(messageId: string, toolCallId: string): string {
  return `${messageId}:${toolCallId}`
}

interface TraceFoldState {
  expandedTraces: ReadonlySet<string>
  expandedToolOutputs: ReadonlySet<string>
  toggleTrace(messageId: string): void
  toggleToolOutput(messageId: string, toolCallId: string): void
  clearTrace(messageId: string): void
}

/** Keeps trace fold expansion across thread switches, view remounts, and virtualizer unmounts. */
export const useTraceFoldStore = create<TraceFoldState>((set) => ({
  expandedTraces: new Set<string>(),
  expandedToolOutputs: new Set<string>(),

  toggleTrace(messageId) {
    set((state) => ({ expandedTraces: toggleKey(state.expandedTraces, messageId) }))
  },

  toggleToolOutput(messageId, toolCallId) {
    const key = toolOutputFoldKey(messageId, toolCallId)
    set((state) => ({ expandedToolOutputs: toggleKey(state.expandedToolOutputs, key) }))
  },

  clearTrace(messageId) {
    set((state) => {
      const prefix = `${messageId}:`
      const hasTrace = state.expandedTraces.has(messageId)
      const hasOutput = Array.from(state.expandedToolOutputs).some((key) => key.startsWith(prefix))
      if (!hasTrace && !hasOutput) return state
      const expandedTraces = new Set(state.expandedTraces)
      expandedTraces.delete(messageId)
      const expandedToolOutputs = new Set(
        Array.from(state.expandedToolOutputs).filter((key) => !key.startsWith(prefix))
      )
      return { expandedTraces, expandedToolOutputs }
    })
  }
}))
