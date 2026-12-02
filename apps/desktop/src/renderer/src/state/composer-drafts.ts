import { create } from 'zustand'

export function composerDraftKey(
  projectId: string,
  threadId: string,
  directAgentId?: string
): string {
  return `cowoo.draft/${projectId}/${directAgentId ? `direct/${directAgentId}` : `thread/${threadId}`}`
}

const useDraftCache = create<Record<string, string>>(() => ({}))
const storageCache = new Map<string, string>()

function storedDraft(key: string): string {
  const cached = storageCache.get(key)
  if (cached !== undefined) {
    return cached
  }
  try {
    const value = localStorage.getItem(key) ?? ''
    storageCache.set(key, value)
    return value
  } catch {
    return ''
  }
}

export function readComposerDraft(key: string): string {
  return useDraftCache.getState()[key] ?? storedDraft(key)
}

export function useComposerDraft(key: string): string {
  return useDraftCache((state) => state[key] ?? storedDraft(key))
}

export function writeComposerDraft(key: string, text: string): void {
  storageCache.set(key, text)
  useDraftCache.setState({ [key]: text })
  try {
    if (text) localStorage.setItem(key, text)
    else localStorage.removeItem(key)
  } catch {
    /* Keep the draft in this window when persistent storage is unavailable. */
  }
}

export function clearSentDraft(key: string, submitted: string): void {
  if ((useDraftCache.getState()[key] ?? storedDraft(key)) === submitted) writeComposerDraft(key, '')
}
