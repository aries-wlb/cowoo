import { execFile } from 'node:child_process'
import { homedir, userInfo } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export async function resolveMacDaemonPath(): Promise<string> {
  const inherited = process.env['PATH'] ?? '/usr/bin:/bin:/usr/sbin:/sbin'
  let shellPath = ''
  try {
    const shell = process.env['SHELL'] || userInfo().shell || '/bin/zsh'
    // Frame the exported PATH so profile banners and logout hooks cannot become path entries.
    const { stdout } = await execFileAsync(
      shell,
      ['-ilc', `exec /bin/sh -c 'printf "\\000%s\\000" "$PATH"'`],
      {
        cwd: homedir(),
        timeout: 3_000,
        killSignal: 'SIGKILL'
      }
    )
    shellPath = stdout.match(/\0([^\0]*)\0/)?.[1] ?? ''
  } catch {
    // Finder can start the app with a minimal PATH even when shell initialization fails.
  }
  const paths = [
    ...shellPath.split(':'),
    ...inherited.split(':'),
    join(homedir(), '.local/bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin'
  ]
  return [...new Set(paths.filter(isAbsolute))].join(':')
}
