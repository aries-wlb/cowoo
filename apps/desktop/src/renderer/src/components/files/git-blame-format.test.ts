import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'
import {
  authorInitials,
  formatRelativeBlameTime,
  remapBlameLines,
  UNCOMMITTED_BLAME_HASH
} from './git-blame-format'

describe('git-blame-format', () => {
  it('computes author initials for single and multi-word names', () => {
    expect(authorInitials('jas0ncn')).toBe('JA')
    expect(authorInitials('Alice Dev')).toBe('AD')
    expect(authorInitials('  ')).toBe('?')
  })

  it('formats relative blame timestamps with just-now fallback', () => {
    const nowMs = 1_700_000_000_000
    expect(formatRelativeBlameTime(1_699_999_980, 'en', 'just now', nowMs)).toBe('just now')
    expect(formatRelativeBlameTime(1_700_000_000 - 3 * 86400, 'en', 'just now', nowMs)).toContain(
      '3'
    )
  })

  it('remaps blame hashes when inserting and editing lines in place', () => {
    const state = EditorState.create({ doc: 'line 1\nline 2\nline 3' })
    const initial = ['aaa', 'bbb', 'ccc']

    // Insert a new line between line 1 and line 2
    const tr1 = state.update({ changes: { from: 6, to: 6, insert: '\ninserted' } })
    const afterInsert = remapBlameLines(initial, tr1.changes, tr1.startState.doc, tr1.newDoc)
    expect(afterInsert).toEqual([UNCOMMITTED_BLAME_HASH, UNCOMMITTED_BLAME_HASH, 'bbb', 'ccc'])

    // Edit line 3 (now line 4) directly without touching lines 2-3
    const tr2 = tr1.state.update({
      changes: { from: tr1.newDoc.line(4).from, to: tr1.newDoc.line(4).to, insert: 'line 3 edited' }
    })
    const afterEdit = remapBlameLines(afterInsert, tr2.changes, tr2.startState.doc, tr2.newDoc)
    expect(afterEdit).toEqual([
      UNCOMMITTED_BLAME_HASH,
      UNCOMMITTED_BLAME_HASH,
      'bbb',
      UNCOMMITTED_BLAME_HASH
    ])
  })
})
