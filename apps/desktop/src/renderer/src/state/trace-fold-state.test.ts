import { beforeEach, describe, expect, it } from 'vitest'
import { toolOutputFoldKey, useTraceFoldStore } from './trace-fold-state'

beforeEach(() => {
  useTraceFoldStore.setState({
    expandedTraces: new Set(),
    expandedToolOutputs: new Set()
  })
})

describe('useTraceFoldStore', () => {
  it('toggles trace and tool output expansion independently per message', () => {
    const store = useTraceFoldStore.getState()
    store.toggleTrace('msg-1')
    store.toggleToolOutput('msg-1', 'tool-a')
    store.toggleTrace('msg-2')

    expect(useTraceFoldStore.getState().expandedTraces.has('msg-1')).toBe(true)
    expect(useTraceFoldStore.getState().expandedTraces.has('msg-2')).toBe(true)
    expect(
      useTraceFoldStore.getState().expandedToolOutputs.has(toolOutputFoldKey('msg-1', 'tool-a'))
    ).toBe(true)

    useTraceFoldStore.getState().clearTrace('msg-1')

    expect(useTraceFoldStore.getState().expandedTraces.has('msg-1')).toBe(false)
    expect(useTraceFoldStore.getState().expandedTraces.has('msg-2')).toBe(true)
    expect(
      useTraceFoldStore.getState().expandedToolOutputs.has(toolOutputFoldKey('msg-1', 'tool-a'))
    ).toBe(false)
  })
})
