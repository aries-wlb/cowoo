import { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { describe, expect, it } from 'vitest'
import { handleMarkdownKey } from './composer-markdown-keys'

function editor(doc: string, anchor = doc.length) {
  let state = EditorState.create({ doc, selection: { anchor } })
  const view = {
    get state() {
      return state
    },
    dispatch(spec: Parameters<EditorState['update']>[0]) {
      state = state.update(spec).state
    }
  } as unknown as EditorView
  return view
}

describe('composer Markdown keys', () => {
  it('creates and exits a code block', () => {
    const view = editor('```ts')
    expect(handleMarkdownKey(view, 'Enter', false)).toBe(true)
    expect(view.state.doc.toString()).toBe('```ts\n\n```')
    expect(handleMarkdownKey(view, 'ArrowDown', false)).toBe(true)
    expect(view.state.doc.toString()).toBe('```ts\n\n```\n')
    expect(view.state.selection.main.head).toBe(view.state.doc.length)
  })
  it('continues and repeatedly indents an empty list item', () => {
    const view = editor('1. First')
    expect(handleMarkdownKey(view, 'Enter', true)).toBe(true)
    expect(view.state.doc.toString()).toBe('1. First\n2. ')
    handleMarkdownKey(view, 'Tab', false)
    handleMarkdownKey(view, 'Tab', false)
    expect(view.state.doc.toString()).toBe('1. First\n        2. ')
    handleMarkdownKey(view, 'Tab', true)
    expect(view.state.doc.toString()).toBe('1. First\n    2. ')
  })
  it('selects and deletes list text without removing the marker', () => {
    const view = editor('    - Example')
    expect(handleMarkdownKey(view, 'ArrowLeft', true, true)).toBe(true)
    expect(view.state.selection.main.from).toBe(6)
    expect(handleMarkdownKey(view, 'Backspace', false, true)).toBe(true)
    expect(view.state.doc.toString()).toBe('    - ')
    view.dispatch({ changes: { from: view.state.doc.length, insert: 'Another' } })
    view.dispatch({ selection: { anchor: view.state.doc.length } })
    expect(handleMarkdownKey(view, 'Backspace', false, true)).toBe(true)
    expect(view.state.doc.toString()).toBe('    - ')
  })
})
