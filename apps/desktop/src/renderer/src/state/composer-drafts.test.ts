import { afterEach, expect, it, vi } from 'vitest'
import {
  clearSentDraft,
  composerDraftKey,
  readEditedComposerDraft,
  writeComposerDraft
} from './composer-drafts'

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

it('distinguishes a deleted mention from a fresh draft and restores defaults after sending', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() })
  const key = composerDraftKey('p', 'explicit-empty')
  expect(readEditedComposerDraft(key)).toBeNull()
  writeComposerDraft(key, '')
  expect(readEditedComposerDraft(key)).toBe('')
  clearSentDraft(key, '@Manager ')
  expect(readEditedComposerDraft(key)).toBe('')
  writeComposerDraft(key, 'question')
  clearSentDraft(key, 'question')
  expect(readEditedComposerDraft(key)).toBeNull()
})
