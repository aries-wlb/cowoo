import { create } from 'zustand'

export function composerDraftKey(
  projectId: string,
  threadId: string,
  directAgentId?: string
): string {
  return `cowoo.draft/${projectId}/${directAgentId ? `direct/${directAgentId}` : `thread/${threadId}`}`
}

const useDraftCache = create<Record<string, string>>(() => ({}))

function storedDraft(key: string): string {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

export function useComposerDraft(key: string): string {
  return useDraftCache((state) => state[key] ?? storedDraft(key))
}

export function writeComposerDraft(key: string, text: string): void {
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
