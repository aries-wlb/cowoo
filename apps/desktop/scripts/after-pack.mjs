import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const desktopDir = resolve(scriptDir, '..')
const stagedDaemonDir = resolve(desktopDir, 'build/daemon')

export default async function afterPack(context) {
  if (!existsSync(resolve(stagedDaemonDir, 'dist/index.js'))) {
    throw new Error(
      `Staged daemon bundle not found at ${stagedDaemonDir}. Run "pnpm --filter @cowoo/desktop stage:daemon" first.`
    )
  }

  const productFilename = context.packager.appInfo.productFilename
  const resourcesDir =
    context.electronPlatformName === 'darwin'
      ? join(context.appOutDir, `${productFilename}.app`, 'Contents', 'Resources')
      : join(context.appOutDir, 'resources')

  const targetDaemonDir = join(resourcesDir, 'daemon')
  rmSync(targetDaemonDir, { recursive: true, force: true })
  cpSync(stagedDaemonDir, targetDaemonDir, {
    recursive: true,
    verbatimSymlinks: true
  })

  console.log(`[after-pack] embedded daemon bundle into ${targetDaemonDir}`)
}
