import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveMacDaemonPath } from './mac-daemon-path'

describe.skipIf(process.platform !== 'darwin')('macOS packaged daemon PATH', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('reads the exported login PATH between profile messages and preserves inherited directories', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'cowoo-shell-'))
    try {
      const shell = join(directory, 'shell')
      writeFileSync(
        shell,
        '#!/bin/sh\nset -eu\n[ "$1" = -ilc ]\necho welcome\nexport PATH="/custom cli/bin:/usr/bin"\n/bin/sh -c "$2"\necho goodbye\n',
        { mode: 0o700 }
      )
      vi.stubEnv('SHELL', shell)
      vi.stubEnv('PATH', '/usr/bin:/bin')
      const paths = (await resolveMacDaemonPath()).split(':')
      expect(paths.slice(0, 3)).toEqual(['/custom cli/bin', '/usr/bin', '/bin'])
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('includes the standalone Codex install directory when shell startup fails', async () => {
    vi.stubEnv('SHELL', '/nonexistent/cowoo-shell')
    vi.stubEnv('PATH', '/usr/bin:/bin')
    expect((await resolveMacDaemonPath()).split(':')).toContain(join(homedir(), '.local/bin'))
  })
})
