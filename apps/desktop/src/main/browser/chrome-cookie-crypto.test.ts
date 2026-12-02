import { createCipheriv, createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  chromeExpiresUtcToUnixSeconds,
  decryptChromeMacCookieValue,
  deriveChromeMacAesKey,
  mapChromeSameSite
} from './chrome-cookie-crypto.js'

function encryptChromeV10(plaintext: Buffer, aesKey: Buffer): Buffer {
  const iv = Buffer.alloc(16, 0x20)
  const cipher = createCipheriv('aes-128-cbc', aesKey, iv)
  return Buffer.concat([Buffer.from('v10', 'ascii'), cipher.update(plaintext), cipher.final()])
}

describe('chrome-cookie-crypto', () => {
  it('decrypts legacy macOS v10 cookies without domain hash prefix', () => {
    const key = deriveChromeMacAesKey('test-safe-storage-secret')
    const encrypted = encryptChromeV10(Buffer.from('session=abc123', 'utf8'), key)
    expect(decryptChromeMacCookieValue(encrypted, key, '.github.com', false)).toBe('session=abc123')
  })

  it('strips SHA256(host_key) prefix for Chrome 130+ (meta version >= 24) cookies', () => {
    const key = deriveChromeMacAesKey('test-safe-storage-secret')
    const hostHash = createHash('sha256').update('.github.com', 'utf8').digest()
    const payload = Buffer.concat([hostHash, Buffer.from('token_xyz', 'utf8')])
    const encrypted = encryptChromeV10(payload, key)

    expect(decryptChromeMacCookieValue(encrypted, key, '.github.com', true)).toBe('token_xyz')
  })

  it('returns null for non-v10 blobs or mismatched keys', () => {
    const key = deriveChromeMacAesKey('secret-a')
    const otherKey = deriveChromeMacAesKey('secret-b')
    const encrypted = encryptChromeV10(Buffer.from('hello', 'utf8'), key)

    expect(decryptChromeMacCookieValue(Buffer.from('plain'), key, 'example.com', false)).toBeNull()
    expect(decryptChromeMacCookieValue(encrypted, otherKey, 'example.com', false)).toBeNull()
  })

  it('converts Chrome WebKit timestamps and SameSite enums accurately', () => {
    // 2026-01-01T00:00:00Z => 1767225600 Unix seconds
    const chromeMicros = (1767225600n + 11644473600n) * 1_000_000n
    expect(chromeExpiresUtcToUnixSeconds(chromeMicros)).toBe(1767225600)
    // Exceeds Number.MAX_SAFE_INTEGER (real Chrome expires_utc value).
    expect(chromeExpiresUtcToUnixSeconds('13440326902761973')).toBe(1795853302)
    expect(chromeExpiresUtcToUnixSeconds(0)).toBeUndefined()

    expect(mapChromeSameSite(0)).toBe('no_restriction')
    expect(mapChromeSameSite(1)).toBe('lax')
    expect(mapChromeSameSite(2)).toBe('strict')
    expect(mapChromeSameSite(-1)).toBe('unspecified')
  })
})
