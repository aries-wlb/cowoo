import { describe, expect, it } from 'vitest'
import {
  matchSitePermissionPattern,
  resolveBrowserSitePermission
} from './browser-permission-matcher.js'
import type { BrowserSitePermissionRule } from './browser-schema.js'

const RULES: BrowserSitePermissionRule[] = [
  {
    id: 'default',
    pattern: 'default',
    permissions: { browse: 'ask', download: 'ask', notifications: 'deny' },
    updatedAt: 1
  },
  {
    id: 'r1',
    pattern: '*.github.com',
    permissions: { browse: 'allow', download: 'ask' },
    updatedAt: 2
  },
  {
    id: 'r2',
    pattern: 'gist.github.com',
    permissions: { browse: 'deny', download: 'allow' },
    updatedAt: 3
  },
  {
    id: 'r3',
    pattern: 'localhost:3000',
    permissions: { browse: 'allow', download: 'allow' },
    updatedAt: 4
  },
  {
    id: 'r4',
    pattern: 'localhost:*',
    permissions: { browse: 'allow', download: 'deny' },
    updatedAt: 5
  }
]

describe('browser site permission matcher', () => {
  it('scores exact host and port rules higher than wildcard patterns', () => {
    expect(
      matchSitePermissionPattern('localhost:3000', 'http://localhost:3000/app')
    ).toBeGreaterThan(matchSitePermissionPattern('localhost:*', 'http://localhost:3000/app'))
    expect(
      matchSitePermissionPattern('gist.github.com', 'https://gist.github.com/abc')
    ).toBeGreaterThan(matchSitePermissionPattern('*.github.com', 'https://gist.github.com/abc'))
  })

  it('resolves permissions using exact > wildcard > default precedence', () => {
    expect(resolveBrowserSitePermission('https://gist.github.com/abc', 'browse', RULES)).toBe(
      'deny'
    )
    expect(resolveBrowserSitePermission('https://gist.github.com/abc', 'download', RULES)).toBe(
      'allow'
    )
    expect(resolveBrowserSitePermission('https://docs.github.com/en', 'browse', RULES)).toBe(
      'allow'
    )
    expect(resolveBrowserSitePermission('https://docs.github.com/en', 'notifications', RULES)).toBe(
      'deny'
    )
    expect(resolveBrowserSitePermission('http://localhost:3000/test', 'download', RULES)).toBe(
      'allow'
    )
    expect(resolveBrowserSitePermission('http://localhost:5173/test', 'download', RULES)).toBe(
      'deny'
    )
    expect(resolveBrowserSitePermission('https://unknown.example', 'browse', RULES)).toBe('ask')
  })
})
