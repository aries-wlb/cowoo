import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const publisher = fileURLToPath(new URL('./publish-mac-r2.sh', import.meta.url))
const result = spawnSync('bash', [publisher, ...process.argv.slice(2)], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
