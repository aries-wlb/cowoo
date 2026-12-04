import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveMacDaemonEnvironment } from './mac-daemon-environment'

describe.skipIf(process.platform !== 'darwin')('macOS packaged daemon environment', () => {
  afterEach(() => vi.unstubAllEnvs())

  it.each(['/custom Claude/profile', undefined])(
    'reads login PATH and Claude config dir (%s)',
    async (configDir) => {
      const directory = mkdtempSync(join(tmpdir(), 'cowoo-shell-'))

      try {
        const shell = join(directory, 'shell')
        writeFileSync(
          shell,
          [
            '#!/bin/sh',
            'set -eu',
            '[ "$1" = -ilc ]',
            'echo welcome',
            'export PATH="/custom cli/bin:/usr/bin"',
            configDir ? `export CLAUDE_CONFIG_DIR="${configDir}"` : 'unset CLAUDE_CONFIG_DIR',
            '/bin/sh -c "$2"',
            'echo goodbye',
            ''
          ].join('\n'),
          { mode: 0o700 }
        )

        vi.stubEnv('SHELL', shell)
        vi.stubEnv('PATH', '/usr/bin:/bin')
        vi.stubEnv('CLAUDE_CONFIG_DIR', '/inherited/profile')

        const env = await resolveMacDaemonEnvironment()

        expect(env.PATH?.split(':').slice(0, 3)).toEqual(['/custom cli/bin', '/usr/bin', '/bin'])
        expect(env.CLAUDE_CONFIG_DIR).toBe(configDir)
      } finally {
        rmSync(directory, { recursive: true, force: true })
      }
    }
  )

  it('preserves the inherited profile and includes .local/bin when shell startup fails', async () => {
    vi.stubEnv('SHELL', '/nonexistent/cowoo-shell')
    vi.stubEnv('PATH', '/usr/bin:/bin')
    vi.stubEnv('CLAUDE_CONFIG_DIR', '/inherited/profile')

    const env = await resolveMacDaemonEnvironment()

    expect(env.PATH?.split(':')).toContain(join(homedir(), '.local/bin'))
    expect(env.CLAUDE_CONFIG_DIR).toBe('/inherited/profile')
  })
})
