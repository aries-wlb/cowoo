import type { GitDiffLineAttribution } from '@cowoo/shared'
import type { DiffHunk, DiffLine } from './diff-patch-parser'

const AUTHOR_COLOR_CLASSES = [
  'bg-sky-400',
  'bg-purple-400',
  'bg-amber-400',
  'bg-emerald-400',
  'bg-pink-400',
  'bg-cyan-400'
] as const

export function authorAccentClass(agentId: string | null): string {
  if (!agentId) return 'bg-muted-foreground/40'
  let hash = 0
  for (let i = 0; i < agentId.length; i++) {
    hash = (hash * 31 + agentId.charCodeAt(i)) >>> 0
  }
  return AUTHOR_COLOR_CLASSES[hash % AUTHOR_COLOR_CLASSES.length]!
}

export function findLineAttribution(
  line: DiffLine,
  attributions: readonly GitDiffLineAttribution[] | undefined
): GitDiffLineAttribution | null {
  if (!attributions?.length || line.kind === 'context') return null
  const side: 'new' | 'old' = line.kind === 'del' ? 'old' : 'new'
  const lineNo = side === 'old' ? line.oldLine : line.newLine
  if (lineNo == null) return null
  return (
    attributions.find((a) => a.side === side && lineNo >= a.startLine && lineNo <= a.endLine) ??
    null
  )
}

export function resolveHunkPrimaryAttribution(
  hunk: DiffHunk,
  attributions: readonly GitDiffLineAttribution[] | undefined
): GitDiffLineAttribution | null {
  if (!attributions?.length) return null
  const counts = new Map<string, { attr: GitDiffLineAttribution; lines: number }>()
  for (const line of hunk.lines) {
    const attr = findLineAttribution(line, attributions)
    if (!attr || attr.authorKind !== 'agent' || !attr.agentId) continue
    const key = `${attr.threadId ?? ''}:${attr.agentId}`
    const prev = counts.get(key)
    if (prev) prev.lines += 1
    else counts.set(key, { attr, lines: 1 })
  }
  let best: { attr: GitDiffLineAttribution; lines: number } | null = null
  for (const e of counts.values()) {
    if (
      !best ||
      e.lines > best.lines ||
      (e.lines === best.lines && e.attr.updatedAt > best.attr.updatedAt)
    ) {
      best = e
    }
  }
  return best?.attr ?? null
}
