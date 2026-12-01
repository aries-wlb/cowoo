import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { startDaemonServer } from './daemon-http-server.js'

const tempDirs: string[] = []

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

describe('daemon HTTP auth and loopback CORS', () => {
  it('allows loopback CORS preflight while enforcing Bearer auth and blocking external origins', async () => {
    const home = mkdtempSync(join(tmpdir(), 'cowoo-http-test-'))
    tempDirs.push(home)
    const daemon = await startDaemonServer({ cowooHome: home })

    try {
      const baseUrl = `http://${daemon.host}:${daemon.port}`

      const preflight = await fetch(`${baseUrl}/api/projects`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost:5173',
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'authorization,content-type'
        }
      })
      expect(preflight.status).toBe(204)
      expect(preflight.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')

      const evilPreflight = await fetch(`${baseUrl}/api/projects`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://evil.example.com',
          'Access-Control-Request-Method': 'GET'
        }
      })
      expect(evilPreflight.headers.get('access-control-allow-origin')).toBeNull()

      const unauth = await fetch(`${baseUrl}/api/projects`, {
        headers: { Origin: 'http://localhost:5173' }
      })
      expect(unauth.status).toBe(401)

      const authed = await fetch(`${baseUrl}/api/projects`, {
        headers: {
          Origin: 'http://localhost:5173',
          Authorization: `Bearer ${daemon.token}`
        }
      })
      expect(authed.status).toBe(200)
      expect(authed.headers.get('access-control-allow-origin')).toBe('http://localhost:5173')
    } finally {
      await daemon.close()
    }
  })
})
