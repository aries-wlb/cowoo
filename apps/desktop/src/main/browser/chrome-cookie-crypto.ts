import { createDecipheriv, createHash, pbkdf2Sync, timingSafeEqual } from 'node:crypto'

const CHROME_MAC_SALT = Buffer.from('saltysalt', 'utf8')
const CHROME_MAC_ITERATIONS = 1003
const CHROME_MAC_KEY_BYTES = 16
const CHROME_MAC_IV = Buffer.alloc(16, 0x20)
const WEBKIT_TO_UNIX_EPOCH_SECONDS = 11644473600n
const MICROS_PER_SECOND = 1_000_000n

export function deriveChromeMacAesKey(safeStoragePassword: string): Buffer {
  return pbkdf2Sync(
    Buffer.from(safeStoragePassword, 'utf8'),
    CHROME_MAC_SALT,
    CHROME_MAC_ITERATIONS,
    CHROME_MAC_KEY_BYTES,
    'sha1'
  )
}

/**
 * Decrypts a Chromium macOS v10/v11 AES-128-CBC cookie blob.
 * Chrome >= 130 (Cookies DB meta version >= 24) prepends SHA256(host_key) to the plaintext.
 */
export function decryptChromeMacCookieValue(
  encryptedValue: Uint8Array,
  aesKey: Buffer,
  hostKey: string,
  stripDomainHash: boolean
): string | null {
  if (encryptedValue.byteLength <= 3) return null
  const buf = Buffer.from(encryptedValue)
  const prefix = buf.subarray(0, 3).toString('ascii')
  if (prefix !== 'v10' && prefix !== 'v11') {
    return null
  }

  try {
    const decipher = createDecipheriv('aes-128-cbc', aesKey, CHROME_MAC_IV)
    const decrypted = Buffer.concat([decipher.update(buf.subarray(3)), decipher.final()])

    if (stripDomainHash && decrypted.length >= 32) {
      const expectedHash = createHash('sha256').update(hostKey, 'utf8').digest()
      if (timingSafeEqual(decrypted.subarray(0, 32), expectedHash)) {
        return decrypted.subarray(32).toString('utf8')
      }
    }

    return decrypted.toString('utf8')
  } catch {
    return null
  }
}

export function chromeExpiresUtcToUnixSeconds(
  expiresUtc: number | bigint | string | null | undefined
): number | undefined {
  if (expiresUtc === null || expiresUtc === undefined || expiresUtc === '') return undefined
  let micros: bigint
  try {
    micros = typeof expiresUtc === 'bigint' ? expiresUtc : BigInt(Math.trunc(Number(expiresUtc)))
    if (typeof expiresUtc === 'string') micros = BigInt(expiresUtc.trim())
  } catch {
    return undefined
  }
  if (micros <= 0n) return undefined
  const unixSeconds = micros / MICROS_PER_SECOND - WEBKIT_TO_UNIX_EPOCH_SECONDS
  if (unixSeconds <= 0n) return undefined
  // Cap extreme far-future expirations (e.g., year 9999) to avoid invalid cookie timestamps.
  const maxUnix = 4_102_444_800n // 2100-01-01T00:00:00Z
  return Number(unixSeconds > maxUnix ? maxUnix : unixSeconds)
}

export function mapChromeSameSite(
  sameSite: number
): 'unspecified' | 'no_restriction' | 'lax' | 'strict' {
  switch (sameSite) {
    case 0:
      return 'no_restriction'
    case 1:
      return 'lax'
    case 2:
      return 'strict'
    default:
      return 'unspecified'
  }
}
