import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'electron-vite'

function resolveBuildMetadata() {
  const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as {
    version?: string
  }
  let version = process.env.COWOO_VERSION || pkg.version || '0.0.0'
  if (version === '0.0.1') {
    try {
      const latestTag = execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v*'], {
        cwd: __dirname,
        encoding: 'utf8'
      }).trim()
      if (latestTag) version = latestTag.replace(/^v/, '')
    } catch {
      // Ignore missing git tags.
    }
  }
  let commitHash = process.env.COWOO_COMMIT_HASH || ''
  if (!commitHash) {
    try {
      commitHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
        cwd: __dirname,
        encoding: 'utf8'
      }).trim()
    } catch {
      commitHash = 'unknown'
    }
  }
  const buildTime = process.env.COWOO_BUILD_TIME || new Date().toISOString()
  return {
    'import.meta.env.VITE_COWOO_VERSION': JSON.stringify(version),
    'import.meta.env.VITE_COWOO_COMMIT': JSON.stringify(commitHash),
    'import.meta.env.VITE_COWOO_BUILD_TIME': JSON.stringify(buildTime)
  }
}

const buildDefine = resolveBuildMetadata()

export default defineConfig(({ mode }) => ({
  main: {
    define: {
      COWOO_APTABASE_APP_KEY: JSON.stringify(
        loadEnv(mode, __dirname, 'COWOO_').COWOO_APTABASE_APP_KEY ?? ''
      )
    },
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/main/index.ts')
      }
    }
  },
  preload: {
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/preload/index.ts'),
        output: {
          format: 'cjs',
          entryFileNames: 'index.cjs'
        }
      }
    }
  },
  renderer: {
    define: buildDefine,
    root: resolve(__dirname, 'src/renderer'),
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer/src')
      }
    },
    build: {
      rollupOptions: {
        input: resolve(__dirname, 'src/renderer/index.html')
      }
    },
    plugins: [react(), tailwindcss()]
  }
}))
