import { afterEach, expect, it, vi } from 'vitest'
import { clearSentDraft, composerDraftKey, writeComposerDraft } from './composer-drafts'

afterEach(() => vi.unstubAllGlobals())

it('isolates unsent text and preserves edits made while a send is pending', () => {
  const storage = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
  })
  const task = composerDraftKey('project', 'thread')
  const direct = composerDraftKey('project', '', 'agent')
  expect(composerDraftKey('project', 'created-thread', 'agent')).toBe(direct)
  expect(composerDraftKey('another-project', '', 'agent')).not.toBe(direct)
  writeComposerDraft(task, 'pending send')
  writeComposerDraft(direct, 'first message')
  writeComposerDraft(task, 'new draft')
  clearSentDraft(task, 'pending send')
  expect(storage.get(task)).toBe('new draft')
  clearSentDraft(task, 'new draft')
  expect(storage.has(task)).toBe(false)
  expect(storage.get(direct)).toBe('first message')
})
