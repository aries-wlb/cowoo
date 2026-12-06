import { describe, expect, it } from 'vitest'
import { buildSplitRows, computeWordDiffPair, parseUnifiedPatch } from './diff-patch-parser'

describe('diff-patch-parser', () => {
  it('parses unified diff hunks with line numbers and aligns split rows', () => {
    const patch = [
      'diff --git a/a.ts b/a.ts',
      '--- a/a.ts',
      '+++ b/a.ts',
      '@@ -10,4 +10,5 @@ export function demo()',
      ' const keep = 1',
      '-const oldVal = 2',
      '+const newVal = 2',
      '+const extra = 3',
      ' return keep'
    ].join('\n')

    const hunks = parseUnifiedPatch(patch)
    expect(hunks).toHaveLength(1)
    expect(hunks[0]?.lines).toHaveLength(5)
    expect(hunks[0]?.lines[1]).toEqual({
      kind: 'del',
      oldLine: 11,
      newLine: null,
      content: 'const oldVal = 2'
    })
    expect(hunks[0]?.lines[2]).toEqual({
      kind: 'add',
      oldLine: null,
      newLine: 11,
      content: 'const newVal = 2'
    })

    const split = buildSplitRows(hunks[0]!.lines)
    expect(split).toHaveLength(4)
    expect(split[1]?.left?.content).toBe('const oldVal = 2')
    expect(split[1]?.right?.content).toBe('const newVal = 2')
    expect(split[2]?.left).toBeNull()
    expect(split[2]?.right?.content).toBe('const extra = 3')

    const words = computeWordDiffPair('const oldVal = 2', 'const newVal = 2')
    expect(words.oldSegments.find((s) => s.changed)?.text).toBe('old')
    expect(words.newSegments.find((s) => s.changed)?.text).toBe('new')
  })
})
