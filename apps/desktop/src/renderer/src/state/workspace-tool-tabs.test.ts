import { expect, it } from 'vitest'
import { closeToolTab, openToolTab, toolTabId, type WorkspaceFileTab } from './workspace-tool-tabs'

it('reuses the preview slot and preserves pinned files and tool panels', () => {
  const a: WorkspaceFileTab = { kind: 'file', projectId: 'project', threadId: null, path: 'a.ts' }
  const b = { ...a, path: 'b.ts' }
  const changes = { kind: 'changes', projectId: 'project', threadId: 'thread' } as const
  let state = openToolTab({ toolTabs: [], activeToolTab: 'home' }, a)
  state = openToolTab(state, changes)
  state = openToolTab(state, b)
  expect(state.toolTabs).toEqual([b, changes])
  state = openToolTab(state, { ...b, pinned: true })
  state = openToolTab(state, a)
  state = openToolTab(state, { ...b, line: 3 })
  expect(state.toolTabs).toEqual([{ ...b, pinned: true, line: 3 }, changes, a])
  expect(state.activeToolTab).toBe(toolTabId(b))
  expect(closeToolTab(state, toolTabId(a)).activeToolTab).toBe(toolTabId(b))
})

it('supports multiple concurrent browser tabs alongside files', () => {
  const first = { kind: 'browser', tabId: 'b1', url: 'https://github.com/' } as const
  const second = { kind: 'browser', tabId: 'b2', url: 'http://localhost:3000/' } as const
  let state = openToolTab({ toolTabs: [], activeToolTab: 'home' }, first)
  state = openToolTab(state, second)
  expect(state.toolTabs).toEqual([first, second])
  expect(state.activeToolTab).toBe('browser/b2')
  state = closeToolTab(state, 'browser/b2')
  expect(state.toolTabs).toEqual([first])
  expect(state.activeToolTab).toBe('browser/b1')
})
