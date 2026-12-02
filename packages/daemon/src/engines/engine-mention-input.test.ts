import { describe, expect, it } from 'vitest'
import { mentionName, mentionToken, workspaceMentions, type WorkspaceMention } from '@cowoo/shared'
import { engineMentionInput } from './engine-mention-input.js'

describe('engine mention input', () => {
  it('preserves file identity, folder kind and UTF-8 ranges while deduplicating skill inputs', () => {
    const refs: WorkspaceMention[] = [
      { kind: 'file', path: 'first/src/登录 1].ts' },
      { kind: 'file', path: 'second/src/登录 1].ts' },
      { kind: 'folder', path: 'first/src' },
      { kind: 'skill', path: '/skills/review/SKILL.md' }
    ]
    const prompt = '请检查 ' + [...refs, refs[3]!].map(mentionToken).join(' ')
    expect([...workspaceMentions(prompt)].map((x) => x.mention)).toEqual([...refs, refs[3]])
    expect(mentionName(refs[0]!)).toBe('登录 1].ts')
    const input = engineMentionInput(prompt, '/workspace')
    expect(input.codex.slice(1)).toEqual([
      { type: 'skill', name: 'review', path: '/skills/review/SKILL.md' }
    ])
    const text = input.codex[0]!
    if (text.type !== 'text') throw new Error('Expected text input')
    expect(
      text.text_elements.map(({ byteRange }) =>
        Buffer.from(text.text).subarray(byteRange.start, byteRange.end).toString()
      )
    ).toEqual([
      '@first/src/登录 1].ts',
      '@second/src/登录 1].ts',
      '@first/src/',
      '[$review](/skills/review/SKILL.md)',
      '[$review](/skills/review/SKILL.md)'
    ])
  })
  it('preserves ordinary text and malformed references', () => {
    const text = 'Ask @Cowoo about @[file:%xx]'
    expect(engineMentionInput(text, '/workspace').text).toBe(text)
  })
})
