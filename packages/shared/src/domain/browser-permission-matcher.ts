import type {
  BrowserPermissionDecision,
  BrowserPermissionType,
  BrowserSitePermissionRule
} from './browser-schema.js'

interface ParsedHostPort {
  readonly hostname: string
  readonly port: string
}

function parseHostPortFromUrl(rawUrl: string): ParsedHostPort | null {
  const UrlCtor = (
    globalThis as { URL?: new (input: string) => { hostname: string; port: string } }
  ).URL
  if (!UrlCtor) return null
  try {
    const parsed = new UrlCtor(rawUrl)
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname) return null
    return { hostname, port: parsed.port }
  } catch {
    return null
  }
}

/**
 * Matches a site permission pattern against a parsed URL host and port.
 * Returns a specificity score (higher wins), or 0 when the pattern does not match.
 *
 * Supported patterns:
 * - "github.com" (exact hostname, any port) -> score 40
 * - "localhost:3000" (exact hostname + exact port) -> score 50
 * - "localhost:*" (exact hostname, any port) -> score 40
 * - "*.github.com" (subdomain wildcard, matches sub.github.com and github.com) -> score 20
 */
export function matchSitePermissionPattern(pattern: string, rawUrl: string): number {
  const normalized = pattern.trim().toLowerCase()
  if (!normalized || normalized === 'default') return 0

  const target = parseHostPortFromUrl(rawUrl)
  if (!target) return 0

  // Strip optional scheme or trailing path if the user pasted a full URL as a pattern.
  const withoutScheme = normalized.replace(/^https?:\/\//, '').split(/[/?#]/, 1)[0] ?? ''
  if (!withoutScheme) return 0

  const colonIndex = withoutScheme.lastIndexOf(':')
  const hasPort = colonIndex > 0 && !withoutScheme.endsWith(']')
  const patternHost = hasPort ? withoutScheme.slice(0, colonIndex) : withoutScheme
  const patternPort = hasPort ? withoutScheme.slice(colonIndex + 1) : '*'

  if (patternPort !== '*' && patternPort !== target.port) {
    return 0
  }

  const portBonus = patternPort !== '*' ? 10 : 0

  if (patternHost.startsWith('*.')) {
    const suffix = patternHost.slice(2)
    if (!suffix) return 0
    if (target.hostname === suffix || target.hostname.endsWith(`.${suffix}`)) {
      return 20 + portBonus + suffix.length * 0.01
    }
    return 0
  }

  if (patternHost === target.hostname) {
    return 40 + portBonus
  }

  return 0
}

export function resolveBrowserSitePermission(
  rawUrl: string,
  permission: BrowserPermissionType,
  rules: readonly BrowserSitePermissionRule[],
  fallback: BrowserPermissionDecision = 'ask'
): BrowserPermissionDecision {
  let bestScore = 0
  let bestDecision: BrowserPermissionDecision | null = null
  let defaultDecision: BrowserPermissionDecision | null = null

  for (const rule of rules) {
    const decision = rule.permissions[permission]
    if (!decision) continue
    if (rule.pattern === 'default') {
      defaultDecision = decision
      continue
    }
    const score = matchSitePermissionPattern(rule.pattern, rawUrl)
    if (score > bestScore) {
      bestScore = score
      bestDecision = decision
    }
  }

  return bestDecision ?? defaultDecision ?? fallback
}
