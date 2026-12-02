import type { PickedBrowserElement } from '@cowoo/shared'
import type { WebContentsView } from 'electron'
import {
  ELEMENT_PICKER_WORLD_ID,
  START_ELEMENT_PICKER_SCRIPT,
  STOP_ELEMENT_PICKER_SCRIPT
} from './element-picker-script.js'

export async function runElementPickerOnView(
  tabId: string,
  view: WebContentsView
): Promise<PickedBrowserElement | null> {
  const wc = view.webContents
  if (wc.isDestroyed()) return null
  try {
    const raw = (await wc.executeJavaScriptInIsolatedWorld(ELEMENT_PICKER_WORLD_ID, [
      { code: START_ELEMENT_PICKER_SCRIPT }
    ])) as Omit<PickedBrowserElement, 'tabId' | 'screenshotDataUrl'> | null
    if (!raw || wc.isDestroyed()) return null

    let screenshotDataUrl: string | undefined
    try {
      const bounds = view.getBounds()
      const maxW = bounds.width || 1200
      const maxH = bounds.height || 800
      const pad = 12
      const x = Math.max(0, Math.floor(raw.boundingRect.x - pad))
      const y = Math.max(0, Math.floor(raw.boundingRect.y - pad))
      const width = Math.max(1, Math.min(maxW - x, Math.ceil(raw.boundingRect.width + pad * 2)))
      const height = Math.max(1, Math.min(maxH - y, Math.ceil(raw.boundingRect.height + pad * 2)))
      const image = await wc.capturePage({ x, y, width, height })
      if (!image.isEmpty()) {
        screenshotDataUrl = image.toDataURL()
      }
    } catch {
      screenshotDataUrl = undefined
    }

    return { ...raw, tabId, screenshotDataUrl }
  } catch {
    return null
  }
}

export function stopElementPickerOnView(view: WebContentsView): void {
  const wc = view.webContents
  if (wc.isDestroyed()) return
  void wc
    .executeJavaScriptInIsolatedWorld(ELEMENT_PICKER_WORLD_ID, [
      { code: STOP_ELEMENT_PICKER_SCRIPT }
    ])
    .catch(() => undefined)
}
