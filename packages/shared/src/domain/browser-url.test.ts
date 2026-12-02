import { describe, expect, it } from 'vitest'
import { formatBrowserDisplayHost, isLocalBrowserUrl, normalizeBrowserUrl } from './browser-url.js'

describe('browser URL normalization', () => {
  it('normalizes explicit http and https URLs', () => {
    expect(normalizeBrowserUrl('https://github.com/jas0ncn/cowoo')).toBe(
      'https://github.com/jas0ncn/cowoo'
    )
    expect(normalizeBrowserUrl('http://localhost:3000/test')).toBe('http://localhost:3000/test')
  })

  it('defaults bare public domains to https and local hosts to http', () => {
    expect(normalizeBrowserUrl('github.com')).toBe('https://github.com/')
    expect(normalizeBrowserUrl('localhost:5173/app')).toBe('http://localhost:5173/app')
    expect(normalizeBrowserUrl('127.0.0.1:8080')).toBe('http://127.0.0.1:8080/')
    expect(normalizeBrowserUrl('my-app.local')).toBe('http://my-app.local/')
  })

  it('rejects non-http schemes, whitespace, and bare non-host words', () => {
    expect(normalizeBrowserUrl('')).toBeNull()
    expect(normalizeBrowserUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeBrowserUrl('file:///etc/passwd')).toBeNull()
    expect(normalizeBrowserUrl('hello world')).toBeNull()
    expect(normalizeBrowserUrl('notadomain')).toBeNull()
  })

  it('identifies local URLs accurately', () => {
    expect(isLocalBrowserUrl('http://localhost:3000')).toBe(true)
    expect(isLocalBrowserUrl('http://127.0.0.1:8080/api')).toBe(true)
    expect(isLocalBrowserUrl('http://[::1]:3000')).toBe(true)
    expect(isLocalBrowserUrl('http://app.localhost:3000')).toBe(true)
    expect(isLocalBrowserUrl('https://github.com')).toBe(false)
  })

  it('formats display host with security flag', () => {
    expect(formatBrowserDisplayHost('https://github.com/org/repo')).toEqual({
      host: 'github.com',
      isSecure: true
    })
    expect(formatBrowserDisplayHost('http://localhost:3000/docs')).toEqual({
      host: 'localhost:3000',
      isSecure: false
    })
  })
})
