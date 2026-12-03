import type { BrowserSettings, BrowserUrlOpenTarget } from './browser-schema.js'
const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z\d+.-]*:/
const HOST_PORT_RE = /^[a-zA-Z0-9.-]+:\d+(?:[/?#]|$)/
const IPV4_HOST_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/

interface ParsedRuntimeUrl {
  readonly protocol: string
  readonly hostname: string
  readonly port: string
  toString(): string
}

type RuntimeUrlConstructor = new (input: string) => ParsedRuntimeUrl

function parseRuntimeUrl(input: string): ParsedRuntimeUrl | null {
  const UrlCtor = (globalThis as { URL?: RuntimeUrlConstructor }).URL
  if (!UrlCtor) return null
  try {
    return new UrlCtor(input)
  } catch {
    return null
  }
}

function isLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local')
  )
}

export function isLocalBrowserUrl(rawUrl: string): boolean {
  const parsed = parseRuntimeUrl(rawUrl)
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) return false
  return isLocalHostname(parsed.hostname)
}

export function resolveBrowserOpenTarget(
  url: string,
  settings: Pick<BrowserSettings, 'localUrlOpenTarget' | 'webUrlOpenTarget'>,
  alternate: boolean
): BrowserUrlOpenTarget {
  if (isLocalBrowserUrl(url)) return settings.localUrlOpenTarget
  if (!alternate) return settings.webUrlOpenTarget
  return settings.webUrlOpenTarget === 'cowoo' ? 'system' : 'cowoo'
}

export function normalizeBrowserUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed || /\s/.test(trimmed)) return null

  let candidate = trimmed
  if (EXPLICIT_SCHEME_RE.test(trimmed) && !HOST_PORT_RE.test(trimmed)) {
    const lower = trimmed.toLowerCase()
    if (!lower.startsWith('http://') && !lower.startsWith('https://')) {
      return null
    }
  } else {
    const hostPortPart = trimmed.split(/[/?#]/, 1)[0] ?? ''
    const bareHost = hostPortPart.startsWith('[')
      ? hostPortPart.slice(0, hostPortPart.indexOf(']') + 1)
      : (hostPortPart.split(':', 1)[0] ?? '')
    const defaultProtocol =
      isLocalHostname(bareHost) || IPV4_HOST_RE.test(bareHost) ? 'http://' : 'https://'
    candidate = `${defaultProtocol}${trimmed}`
  }

  const parsed = parseRuntimeUrl(candidate)
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) return null
  if (!parsed.hostname) return null
  if (
    !isLocalHostname(parsed.hostname) &&
    !IPV4_HOST_RE.test(parsed.hostname) &&
    !parsed.hostname.includes('.') &&
    !parsed.port
  ) {
    return null
  }
  return parsed.toString()
}

export interface BrowserDisplayHost {
  readonly host: string
  readonly isSecure: boolean
}

export function formatBrowserDisplayHost(rawUrl: string): BrowserDisplayHost {
  const parsed = parseRuntimeUrl(rawUrl)
  if (!parsed) return { host: rawUrl, isSecure: false }
  const isSecure = parsed.protocol === 'https:'
  const host = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname
  return { host: host || rawUrl, isSecure }
}
