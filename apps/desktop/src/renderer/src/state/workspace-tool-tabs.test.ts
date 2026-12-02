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
