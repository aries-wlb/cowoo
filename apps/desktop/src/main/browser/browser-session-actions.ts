import type { BrowserDevicePreset, ClearBrowserDataInput } from '@cowoo/shared'
import type { Session, WebContents } from 'electron'

const DEVICE_PRESETS: Record<
  Exclude<BrowserDevicePreset, 'desktop'>,
  { width: number; height: number; deviceScaleFactor: number }
> = {
  mobile: { width: 390, height: 844, deviceScaleFactor: 2 },
  tablet: { width: 768, height: 1024, deviceScaleFactor: 2 }
}

export function applyDevicePreset(wc: WebContents, preset: BrowserDevicePreset): void {
  if (preset === 'desktop') {
    wc.disableDeviceEmulation()
    return
  }
  const cfg = DEVICE_PRESETS[preset]
  wc.enableDeviceEmulation({
    screenPosition: 'mobile',
    screenSize: { width: cfg.width, height: cfg.height },
    viewPosition: { x: 0, y: 0 },
    deviceScaleFactor: cfg.deviceScaleFactor,
    viewSize: { width: cfg.width, height: cfg.height },
    scale: 1
  })
}

export async function clearBrowserSessionData(
  browserSession: Session,
  input: ClearBrowserDataInput
): Promise<void> {
  if (input.cache) {
    await browserSession.clearCache()
  }
  const storages: Array<
    'cookies' | 'localstorage' | 'indexdb' | 'serviceworkers' | 'cachestorage' | 'shadercache'
  > = []
  if (input.cookies) storages.push('cookies')
  if (input.storage) {
    storages.push('localstorage', 'indexdb', 'serviceworkers', 'cachestorage', 'shadercache')
  }
  if (storages.length > 0) {
    await browserSession.clearStorageData({ storages })
  }
}
