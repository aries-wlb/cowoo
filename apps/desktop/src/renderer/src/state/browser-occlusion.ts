import { useLayoutEffect } from 'react'
import { create } from 'zustand'

interface BrowserOcclusionState {
  readonly count: number
}

const useBrowserOcclusionStore = create<BrowserOcclusionState>(() => ({ count: 0 }))

/**
 * Acquires a reference-counted occlusion lock that temporarily hides the native
 * Electron WebContentsView so DOM modals, popovers, and lightboxes render above it.
 */
export function acquireBrowserOcclusion(): () => void {
  let released = false
  useBrowserOcclusionStore.setState((state) => ({ count: state.count + 1 }))
  return () => {
    if (released) return
    released = true
    useBrowserOcclusionStore.setState((state) => ({ count: Math.max(0, state.count - 1) }))
  }
}

export function isBrowserOccluded(): boolean {
  return useBrowserOcclusionStore.getState().count > 0
}

export function useIsBrowserOccluded(): boolean {
  return useBrowserOcclusionStore((state) => state.count > 0)
}

export function useBrowserOcclusion(active: boolean): void {
  useLayoutEffect(() => {
    if (!active) return
    return acquireBrowserOcclusion()
  }, [active])
}

/** Mount inside a Radix Portal so occlusion activates only while the portal is open. */
export function BrowserOcclusionGuard(): null {
  useBrowserOcclusion(true)
  return null
}
