import { execFile } from 'node:child_process'
import { homedir, userInfo } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import { writeDiagnosticLog, diagnosticErrorCode } from '@cowoo/shared'

const execFileAsync = promisify(execFile)

export async function resolveMacDaemonEnvironment(): Promise<NodeJS.ProcessEnv> {
  const inherited = process.env['PATH'] ?? '/usr/bin:/bin:/usr/sbin:/sbin'
  let shellPath = ''
  let claudeConfigDir = process.env['CLAUDE_CONFIG_DIR']

  try {
    const shell = process.env['SHELL'] || userInfo().shell || '/bin/zsh'

    // Read only exported launch settings and frame them to ignore shell startup messages.
    const { stdout } = await execFileAsync(
      shell,
      ['-ilc', `exec /bin/sh -c 'printf "\\000%s\\000%s\\000" "$PATH" "$CLAUDE_CONFIG_DIR"'`],
      {
        cwd: homedir(),
        timeout: 3_000,
        killSignal: 'SIGKILL'
      }
    )

    const settings = stdout.match(/\0([^\0]*)\0([^\0]*)\0/)
    if (settings) {
      shellPath = settings[1] ?? ''
      // Explicitly setting ~/.claude can change the Keychain identity of the default profile.
      claudeConfigDir = settings[2] || undefined
    }
  } catch (error) {
    writeDiagnosticLog(console.warn, 'desktop', 'login_shell_environment_failed', {
      code: diagnosticErrorCode(error)
    })
  }

  const paths = [
    ...shellPath.split(':'),
    ...inherited.split(':'),
    join(homedir(), '.local/bin'),
    '/opt/homebrew/bin',
    '/usr/local/bin'
  ]

  return {
    PATH: [...new Set(paths.filter(isAbsolute))].join(':'),
    CLAUDE_CONFIG_DIR: claudeConfigDir
  }
}
