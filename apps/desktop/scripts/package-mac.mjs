import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { extractChangelogSection } from '../../../scripts/release-changelog.mjs'

const packageFile = new URL('../package.json', import.meta.url)
const { version } = JSON.parse(readFileSync(packageFile, 'utf8'))
const changelog = readFileSync(new URL('../../../CHANGELOG.md', import.meta.url), 'utf8')
const notesFolder = new URL('../build/', import.meta.url)
mkdirSync(notesFolder, { recursive: true })
writeFileSync(
  new URL('update-release-notes.md', notesFolder),
  extractChangelogSection(changelog, `v${version}`) ?? ''
)

const envPath = new URL('../../../.env', import.meta.url)
const localEnv = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {}
const env = { ...process.env }
for (const [key, value] of Object.entries(localEnv)) {
  if (/^(APPLE_|CSC_)/u.test(key) && value) env[key] ??= value
}

const cli = fileURLToPath(import.meta.resolve('electron-builder/cli.js'))
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  env,
  stdio: 'inherit'
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
