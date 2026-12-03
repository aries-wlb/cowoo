import { useLayoutEffect } from 'react'
import { create } from 'zustand'

export function composerDraftKey(
  projectId: string,
  threadId: string,
  directAgentId?: string
): string {
  return `cowoo.draft/${projectId}/${directAgentId ? `direct/${directAgentId}` : `thread/${threadId}`}`
}

const useDraftCache = create<Record<string, string | undefined>>(() => ({}))
const storageCache = new Map<string, string | null>()
const defaultMentions = new Map<string, string>()

function storedDraft(key: string): string | null {
  const cached = storageCache.get(key)
  if (cached !== undefined) {
    return cached
  }
  try {
    const value = localStorage.getItem(key) ?? null
    storageCache.set(key, value)
    return value
  } catch {
    return null
  }
}

export function readEditedComposerDraft(key: string) {
  return useDraftCache.getState()[key] ?? storedDraft(key)
}

export function readComposerDraft(key: string): string {
  return readEditedComposerDraft(key) ?? defaultMentions.get(key) ?? ''
}

export function useComposerDraft(key: string, defaultMention: string): string {
  useLayoutEffect(() => {
    defaultMentions.set(key, defaultMention)
    return () => {
      defaultMentions.delete(key)
    }
  }, [key, defaultMention])
  return useDraftCache((state) => state[key] ?? storedDraft(key) ?? defaultMention)
}

export function writeComposerDraft(key: string, text: string): void {
  storageCache.set(key, text)
  useDraftCache.setState({ [key]: text })
  try {
    localStorage.setItem(key, text)
  } catch {
    /* Keep the draft in this window when persistent storage is unavailable. */
  }
}

export function clearSentDraft(key: string, submitted: string): void {
  if (readComposerDraft(key) !== submitted) return
  storageCache.set(key, null)
  useDraftCache.setState({ [key]: undefined })
  try {
    localStorage.removeItem(key)
  } catch {
    /* Storage can be disabled. */
  }
}
