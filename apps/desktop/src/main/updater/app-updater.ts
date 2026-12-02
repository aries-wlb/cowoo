import { createInitialAppUpdateState, type AppUpdateState } from '@cowoo/shared'
import { app } from 'electron'
import electronUpdater, { type UpdateInfo } from 'electron-updater'

const { autoUpdater } = electronUpdater

const INITIAL_CHECK_DELAY_MS = 10_000
const PERIODIC_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000
const PROGRESS_EMIT_INTERVAL_MS = 250
const GITHUB_RELEASES_URL = 'https://github.com/jas0ncn/cowoo/releases'

function normalizeReleaseNotes(raw: UpdateInfo['releaseNotes']): string | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    return trimmed || null
  }
  if (Array.isArray(raw)) {
    const joined = raw
      .map((item) => (typeof item.note === 'string' ? item.note.trim() : ''))
      .filter(Boolean)
      .join('\n\n')
    return joined || null
  }
  return null
}

function releaseTagUrl(version?: string | null): string {
  return version ? `${GITHUB_RELEASES_URL}/tag/v${version.replace(/^v/i, '')}` : GITHUB_RELEASES_URL
}

export interface AppUpdaterOptions {
  readonly onStateChange: (state: AppUpdateState) => void
  readonly onBeforeInstall: () => void
}

export class AppUpdaterController {
  private state: AppUpdateState
  private initialTimer: ReturnType<typeof setTimeout> | null = null
  private intervalTimer: ReturnType<typeof setInterval> | null = null
  private lastProgressEmitAt = 0
  private initialized = false

  constructor(private readonly options: AppUpdaterOptions) {
    this.state = {
      ...createInitialAppUpdateState(app.getVersion()),
      phase: app.isPackaged ? 'idle' : 'unsupported',
      releaseUrl: GITHUB_RELEASES_URL
    }
  }

  getState(): AppUpdateState {
    return this.state
  }

  private updateState(patch: Partial<AppUpdateState>): void {
    this.state = { ...this.state, ...patch }
    this.options.onStateChange(this.state)
  }

  start(): void {
    if (!app.isPackaged || this.initialized) {
      return
    }
    this.initialized = true

    autoUpdater.autoDownload = true
    autoUpdater.autoInstallOnAppQuit = true

    autoUpdater.on('checking-for-update', () => {
      this.updateState({
        phase: 'checking',
        errorMessage: null
      })
    })

    autoUpdater.on('update-available', (info: UpdateInfo) => {
      this.updateState({
        phase: 'available',
        availableVersion: info.version,
        releaseName: info.releaseName ?? null,
        releaseNotes: normalizeReleaseNotes(info.releaseNotes),
        downloadPercent: 0,
        errorMessage: null,
        lastCheckedAt: Date.now(),
        releaseUrl: releaseTagUrl(info.version)
      })
    })

    autoUpdater.on('update-not-available', () => {
      this.updateState({
        phase: 'up_to_date',
        availableVersion: null,
        releaseName: null,
        releaseNotes: null,
        downloadPercent: null,
        errorMessage: null,
        lastCheckedAt: Date.now(),
        releaseUrl: GITHUB_RELEASES_URL
      })
    })

    autoUpdater.on('download-progress', (progress) => {
      const now = Date.now()
      const percent = Math.max(0, Math.min(100, Math.round(progress.percent)))
      if (percent < 100 && now - this.lastProgressEmitAt < PROGRESS_EMIT_INTERVAL_MS) {
        return
      }
      this.lastProgressEmitAt = now
      this.updateState({
        phase: 'downloading',
        downloadPercent: percent
      })
    })

    autoUpdater.on('update-downloaded', (info: UpdateInfo) => {
      this.updateState({
        phase: 'downloaded',
        availableVersion: info.version,
        releaseName: info.releaseName ?? this.state.releaseName,
        releaseNotes: normalizeReleaseNotes(info.releaseNotes) ?? this.state.releaseNotes,
        downloadPercent: 100,
        errorMessage: null,
        lastCheckedAt: Date.now(),
        releaseUrl: releaseTagUrl(info.version)
      })
    })

    autoUpdater.on('error', (error: Error) => {
      this.updateState({
        phase: 'error',
        downloadPercent: null,
        errorMessage: error.message || 'Update check failed.',
        lastCheckedAt: Date.now()
      })
    })

    this.initialTimer = setTimeout(() => {
      void this.checkForUpdates()
    }, INITIAL_CHECK_DELAY_MS)
    this.initialTimer.unref()

    this.intervalTimer = setInterval(() => {
      void this.checkForUpdates()
    }, PERIODIC_CHECK_INTERVAL_MS)
    this.intervalTimer.unref()
  }

  stop(): void {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer)
      this.initialTimer = null
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer)
      this.intervalTimer = null
    }
  }

  async checkForUpdates(): Promise<AppUpdateState> {
    if (!app.isPackaged) {
      this.updateState({
        phase: 'unsupported',
        lastCheckedAt: Date.now(),
        releaseUrl: GITHUB_RELEASES_URL
      })
      return this.state
    }
    if (this.state.phase === 'checking' || this.state.phase === 'downloading') {
      return this.state
    }
    try {
      await autoUpdater.checkForUpdates()
    } catch (error) {
      this.updateState({
        phase: 'error',
        errorMessage: error instanceof Error ? error.message : String(error),
        lastCheckedAt: Date.now()
      })
    }
    return this.state
  }

  quitAndInstall(): void {
    if (!app.isPackaged || this.state.phase !== 'downloaded') {
      return
    }
    // Stop owned cowoo-daemon before replacing the app bundle so SQLite locks close cleanly.
    this.options.onBeforeInstall()
    autoUpdater.quitAndInstall(false, true)
  }
}
