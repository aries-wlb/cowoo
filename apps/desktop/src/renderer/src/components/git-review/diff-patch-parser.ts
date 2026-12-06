export interface DiffLine {
  readonly kind: 'context' | 'add' | 'del'
  readonly oldLine: number | null
  readonly newLine: number | null
  readonly content: string
}

export interface DiffHunk {
  readonly index: number
  readonly header: string
  readonly oldStart: number
  readonly newStart: number
  readonly lines: readonly DiffLine[]
}

export interface SplitDiffRow {
  readonly left: DiffLine | null
  readonly right: DiffLine | null
}

export interface WordSegment {
  readonly text: string
  readonly changed: boolean
}

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/

export function parseUnifiedPatch(patch: string): DiffHunk[] {
  if (!patch) return []
  const rawLines = patch.split('\n')
  const hunks: DiffHunk[] = []
  let current: { header: string; oldStart: number; newStart: number; lines: DiffLine[] } | null =
    null
  let oldNum = 0
  let newNum = 0

  for (const raw of rawLines) {
    const match = HUNK_HEADER_RE.exec(raw)
    if (match) {
      if (current) {
        hunks.push({ ...current, index: hunks.length })
      }
      oldNum = Number.parseInt(match[1] ?? '1', 10)
      newNum = Number.parseInt(match[2] ?? '1', 10)
      current = { header: raw, oldStart: oldNum, newStart: newNum, lines: [] }
      continue
    }
    if (!current) continue
    if (raw.startsWith('\\ No newline at end of file')) continue

    if (raw.startsWith('+')) {
      current.lines.push({ kind: 'add', oldLine: null, newLine: newNum, content: raw.slice(1) })
      newNum += 1
    } else if (raw.startsWith('-')) {
      current.lines.push({ kind: 'del', oldLine: oldNum, newLine: null, content: raw.slice(1) })
      oldNum += 1
    } else {
      const content = raw.startsWith(' ') ? raw.slice(1) : raw
      current.lines.push({ kind: 'context', oldLine: oldNum, newLine: newNum, content })
      oldNum += 1
      newNum += 1
    }
  }

  if (current) {
    hunks.push({ ...current, index: hunks.length })
  }
  return hunks
}

export function buildSplitRows(lines: readonly DiffLine[]): SplitDiffRow[] {
  const rows: SplitDiffRow[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]!
    if (line.kind === 'context') {
      rows.push({ left: line, right: line })
      i += 1
      continue
    }

    const dels: DiffLine[] = []
    const adds: DiffLine[] = []
    while (i < lines.length && lines[i]!.kind === 'del') {
      dels.push(lines[i]!)
      i += 1
    }
    while (i < lines.length && lines[i]!.kind === 'add') {
      adds.push(lines[i]!)
      i += 1
    }

    const pairCount = Math.max(dels.length, adds.length)
    for (let k = 0; k < pairCount; k++) {
      rows.push({ left: dels[k] ?? null, right: adds[k] ?? null })
    }
  }

  return rows
}

export function computeWordDiffPair(
  oldText: string,
  newText: string
): { oldSegments: WordSegment[]; newSegments: WordSegment[] } {
  if (oldText === newText) {
    return {
      oldSegments: [{ text: oldText, changed: false }],
      newSegments: [{ text: newText, changed: false }]
    }
  }

  let prefix = 0
  const minLen = Math.min(oldText.length, newText.length)
  while (prefix < minLen && oldText[prefix] === newText[prefix]) {
    prefix += 1
  }

  let suffix = 0
  while (
    suffix < minLen - prefix &&
    oldText[oldText.length - 1 - suffix] === newText[newText.length - 1 - suffix]
  ) {
    suffix += 1
  }

  const build = (text: string): WordSegment[] => {
    const segs: WordSegment[] = []
    if (prefix > 0) segs.push({ text: text.slice(0, prefix), changed: false })
    const midEnd = text.length - suffix
    if (midEnd > prefix) segs.push({ text: text.slice(prefix, midEnd), changed: true })
    if (suffix > 0) segs.push({ text: text.slice(midEnd), changed: false })
    return segs
  }

  return { oldSegments: build(oldText), newSegments: build(newText) }
}
