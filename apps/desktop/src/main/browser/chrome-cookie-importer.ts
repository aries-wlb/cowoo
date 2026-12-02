import { execFile } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import type {
  ChromeCookieImportResult,
  ChromeProfileInfo,
  ChromeProfilesDiscoveryResult
} from '@cowoo/shared'
import type { Session } from 'electron'
import {
  chromeExpiresUtcToUnixSeconds,
  decryptChromeMacCookieValue,
  deriveChromeMacAesKey,
  mapChromeSameSite
} from './chrome-cookie-crypto.js'

const execFileAsync = promisify(execFile)

interface ChromeLocalState {
  profile?: {
    info_cache?: Record<
      string,
      {
        name?: string
        user_name?: string
        gaia_name?: string
      }
    >
  }
}

interface ChromeCookieRow {
  host_key: string
  name: string
  value: string
  encrypted_value: Uint8Array | null
  path: string
  expires_utc: string | null
  is_secure: number
  is_httponly: number
  samesite: number
}

export function defaultChromeUserDataDir(): string {
  return join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome')
}

function isPermissionError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code
  return code === 'EPERM' || code === 'EACCES'
}

export function listLocalChromeProfiles(customChromeDir?: string): ChromeProfilesDiscoveryResult {
  const baseDir = customChromeDir?.trim() || defaultChromeUserDataDir()
  if (process.platform !== 'darwin') {
    return { profiles: [], chromeDir: baseDir, permissionDenied: false }
  }

  const localStatePath = join(baseDir, 'Local State')
  try {
    const raw = readFileSync(localStatePath, 'utf8')
    const parsed = JSON.parse(raw) as ChromeLocalState
    const cache = parsed.profile?.info_cache ?? {}
    const profiles: ChromeProfileInfo[] = Object.entries(cache)
      .filter(([dirName]) => dirName && !dirName.includes('/') && !dirName.includes('..'))
      .map(([dirName, info]) => ({
        id: dirName,
        name: info.name?.trim() || info.gaia_name?.trim() || dirName,
        userName: info.user_name?.trim() ?? '',
        hasCookies: existsSync(join(baseDir, dirName, 'Cookies'))
      }))
      .toSorted((a, b) =>
        a.id === 'Default' ? -1 : b.id === 'Default' ? 1 : a.name.localeCompare(b.name)
      )
    return { profiles, chromeDir: baseDir, permissionDenied: false }
  } catch (error) {
    if (isPermissionError(error)) {
      return { profiles: [], chromeDir: baseDir, permissionDenied: true }
    }
    // Allow selecting a single Chrome profile directory (e.g. Default/) directly.
    try {
      if (existsSync(join(baseDir, 'Cookies'))) {
        return {
          profiles: [
            { id: '.', name: basename(baseDir) || 'Chrome', userName: '', hasCookies: true }
          ],
          chromeDir: baseDir,
          permissionDenied: false
        }
      }
    } catch (innerError) {
      if (isPermissionError(innerError)) {
        return { profiles: [], chromeDir: baseDir, permissionDenied: true }
      }
    }
    return { profiles: [], chromeDir: baseDir, permissionDenied: false }
  }
}

async function readChromeSafeStoragePassword(): Promise<string> {
  const { stdout } = await execFileAsync(
    'security',
    ['find-generic-password', '-s', 'Chrome Safe Storage', '-w'],
    { timeout: 30_000 }
  )
  return stdout.trim()
}

export async function importChromeProfileCookies(
  profileId: string,
  browserSession: Session,
  customChromeDir?: string
): Promise<ChromeCookieImportResult> {
  if (process.platform !== 'darwin') {
    return {
      imported: 0,
      skipped: 0,
      error: 'Chrome cookie import is currently supported on macOS.'
    }
  }

  const discovery = listLocalChromeProfiles(customChromeDir)
  if (discovery.permissionDenied) {
    return {
      imported: 0,
      skipped: 0,
      error:
        'macOS denied access to Chrome data. Grant Full Disk Access or select the folder manually.'
    }
  }

  const profile = discovery.profiles.find((item) => item.id === profileId)
  if (!profile || !profile.hasCookies) {
    return {
      imported: 0,
      skipped: 0,
      error: 'Selected Chrome profile cookies database was not found.'
    }
  }

  let aesKey: Buffer
  try {
    const secret = await readChromeSafeStoragePassword()
    if (!secret) {
      return { imported: 0, skipped: 0, error: 'Chrome Safe Storage key was empty.' }
    }
    aesKey = deriveChromeMacAesKey(secret)
  } catch {
    return {
      imported: 0,
      skipped: 0,
      error: 'macOS Keychain access for "Chrome Safe Storage" was denied or unavailable.'
    }
  }

  const sourceDir = profile.id === '.' ? discovery.chromeDir : join(discovery.chromeDir, profile.id)
  const tempDir = mkdtempSync(join(tmpdir(), 'cowoo-chrome-cookies-'))
  let db: DatabaseSync | null = null

  try {
    const tempDbPath = join(tempDir, 'Cookies')
    copyFileSync(join(sourceDir, 'Cookies'), tempDbPath)
    for (const suffix of ['-wal', '-shm']) {
      const sidecar = join(sourceDir, `Cookies${suffix}`)
      if (existsSync(sidecar)) {
        copyFileSync(sidecar, `${tempDbPath}${suffix}`)
      }
    }

    db = new DatabaseSync(tempDbPath, { readOnly: true })
    const metaRow = db.prepare("SELECT value FROM meta WHERE key = 'version'").get() as
      | { value?: string }
      | undefined
    const dbVersion = Number(metaRow?.value ?? '0')
    const stripDomainHash = Number.isFinite(dbVersion) && dbVersion >= 24

    const rows = db
      .prepare(
        `SELECT host_key, name, value, encrypted_value, path, CAST(expires_utc AS TEXT) AS expires_utc, is_secure, is_httponly, samesite
         FROM cookies`
      )
      .all() as unknown as ChromeCookieRow[]

    const nowSeconds = Math.floor(Date.now() / 1000)
    let imported = 0
    let skipped = 0

    for (const row of rows) {
      const expirationDate = chromeExpiresUtcToUnixSeconds(row.expires_utc)
      if (expirationDate !== undefined && expirationDate <= nowSeconds) {
        skipped += 1
        continue
      }

      let cookieValue = row.value || ''
      if (!cookieValue && row.encrypted_value && row.encrypted_value.byteLength > 0) {
        const decrypted = decryptChromeMacCookieValue(
          row.encrypted_value,
          aesKey,
          row.host_key,
          stripDomainHash
        )
        if (decrypted === null) {
          skipped += 1
          continue
        }
        cookieValue = decrypted
      }

      const cleanHost = row.host_key.replace(/^\.+/, '')
      if (!cleanHost || !row.name) {
        skipped += 1
        continue
      }

      const protocol = row.is_secure ? 'https' : 'http'
      const cookiePath = row.path || '/'
      const url = `${protocol}://${cleanHost}${cookiePath}`

      try {
        await browserSession.cookies.set({
          url,
          name: row.name,
          value: cookieValue,
          domain: row.host_key.startsWith('.') ? row.host_key : undefined,
          path: cookiePath,
          secure: Boolean(row.is_secure),
          httpOnly: Boolean(row.is_httponly),
          sameSite: mapChromeSameSite(row.samesite),
          expirationDate
        })
        imported += 1
      } catch {
        skipped += 1
      }
    }

    return { imported, skipped }
  } catch (error) {
    return {
      imported: 0,
      skipped: 0,
      error: error instanceof Error ? error.message : 'Failed to read Chrome cookies database.'
    }
  } finally {
    db?.close()
    rmSync(tempDir, { recursive: true, force: true })
  }
}
