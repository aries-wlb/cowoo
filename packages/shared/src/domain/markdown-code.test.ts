import { describe, expect, it } from 'vitest'
import { maskMarkdownCode } from './markdown-code.js'
import { workspaceMentions } from './workspace-mentions.js'

describe('Markdown code mentions', () => {
  it('preserves offsets and ignores references in code', () => {
    const text = '@[file:one] `@[file:two]`\n```ts\n@[file:three]\n```\n@[file:four]'
    const masked = maskMarkdownCode(text)
    expect(masked.length).toBe(text.length)
    expect([...workspaceMentions(text)].map((item) => [item.mention.path, item.from])).toEqual([
      ['one', text.indexOf('@[file:one]')],
      ['four', text.indexOf('@[file:four]')]
    ])
  })
})
