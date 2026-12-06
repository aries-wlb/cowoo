import type { ChangeDesc, Text } from '@codemirror/state'
import type { GitBlameCommit } from '@cowoo/shared'

export const UNCOMMITTED_BLAME_HASH = '0000000000000000000000000000000000000000'

export function createUncommittedCommit(author: string, summary: string): GitBlameCommit {
  return {
    hash: UNCOMMITTED_BLAME_HASH,
    shortHash: '',
    author,
    authorEmail: '',
    authorTime: 0,
    summary,
    uncommitted: true
  }
}

export function formatRelativeBlameTime(
  unixSeconds: number,
  locale: string,
  justNowLabel: string,
  nowMs = Date.now()
): string {
  if (!unixSeconds) return ''
  const diffSec = Math.round(unixSeconds - nowMs / 1000)
  const absSec = Math.abs(diffSec)
  if (absSec < 45) return justNowLabel

  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (absSec < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (absSec < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), 'day')
  if (absSec < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), 'month')
  return rtf.format(Math.round(diffSec / (86400 * 365)), 'year')
}

export function formatAbsoluteBlameTime(unixSeconds: number, locale: string): string {
  if (!unixSeconds) return ''
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(unixSeconds * 1000))
  } catch {
    return new Date(unixSeconds * 1000).toLocaleString()
  }
}

export function authorInitials(author: string): string {
  const parts = author.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase()
}

export function remapBlameLines(
  lines: readonly string[],
  changes: ChangeDesc,
  oldDoc: Text,
  newDoc: Text
): string[] {
  if (lines.length === 0) return []
  const next = Array.from({ length: newDoc.lines }, () => UNCOMMITTED_BLAME_HASH)

  // Copy untouched spans from old line numbers to their shifted new line numbers.
  const touchedOldLines = new Set<number>()
  changes.iterChangedRanges((fromA, toA, fromB, toB) => {
    const startA = oldDoc.lineAt(fromA).number
    const endA = oldDoc.lineAt(toA).number
    for (let ln = startA; ln <= endA; ln++) touchedOldLines.add(ln)
    const startB = newDoc.lineAt(fromB).number
    const endB = newDoc.lineAt(toB).number
    for (let ln = startB; ln <= endB; ln++) next[ln - 1] = UNCOMMITTED_BLAME_HASH
  })

  for (let oldLineNum = 1; oldLineNum <= Math.min(oldDoc.lines, lines.length); oldLineNum++) {
    if (touchedOldLines.has(oldLineNum)) continue
    const oldPos = oldDoc.line(oldLineNum).from
    const mappedPos = changes.mapPos(oldPos, 1)
    const newLineNum = newDoc.lineAt(mappedPos).number
    if (newLineNum >= 1 && newLineNum <= next.length) {
      next[newLineNum - 1] = lines[oldLineNum - 1] ?? UNCOMMITTED_BLAME_HASH
    }
  }

  return next
}
