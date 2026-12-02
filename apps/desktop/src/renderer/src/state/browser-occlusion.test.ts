import { describe, expect, it } from 'vitest'
import { acquireBrowserOcclusion, isBrowserOccluded } from './browser-occlusion'

describe('browser occlusion ref-counting', () => {
  it('tracks nested overlays and makes release callbacks idempotent', () => {
    expect(isBrowserOccluded()).toBe(false)

    const releaseFirst = acquireBrowserOcclusion()
    expect(isBrowserOccluded()).toBe(true)

    const releaseSecond = acquireBrowserOcclusion()
    expect(isBrowserOccluded()).toBe(true)

    releaseFirst()
    releaseFirst() // Idempotent second release must not affect the nested lock.
    expect(isBrowserOccluded()).toBe(true)

    releaseSecond()
    expect(isBrowserOccluded()).toBe(false)
  })
})
