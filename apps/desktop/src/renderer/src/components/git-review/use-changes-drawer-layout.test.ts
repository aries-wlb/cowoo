import { describe, expect, it } from 'vitest'
import {
  computeChangesDrawerLayout,
  MIN_DIFF_PANE_WIDTH,
  MIN_PINNED_SIDEBAR_WIDTH
} from './use-changes-drawer-layout'

describe('computeChangesDrawerLayout', () => {
  it('falls back from pinned to floating on narrow sidebars and restores pinning when widened', () => {
    // Initial narrow launch (360px < 560px) with saved pinned preference.
    const narrowInit = computeChangesDrawerLayout(360, true, 276)
    expect(narrowInit.canPin).toBe(false)
    expect(narrowInit.effectivePinned).toBe(false)
    expect(narrowInit.effectiveWidth).toBeLessThanOrEqual(360 - 16)

    // Wide sidebar (760px >= 560px) allows pinned docked layout and preserves diff pane budget.
    const wide = computeChangesDrawerLayout(760, true, 276)
    expect(wide.canPin).toBe(true)
    expect(wide.effectivePinned).toBe(true)
    expect(wide.effectiveWidth).toBe(276)
    expect(760 - wide.effectiveWidth).toBeGreaterThanOrEqual(MIN_DIFF_PANE_WIDTH)

    // Dragging wide -> narrow immediately switches to floating while keeping user preference intact.
    const narrowed = computeChangesDrawerLayout(MIN_PINNED_SIDEBAR_WIDTH - 1, true, 276)
    expect(narrowed.canPin).toBe(false)
    expect(narrowed.effectivePinned).toBe(false)

    // Dragging back wide restores docked pinned state cleanly.
    const restored = computeChangesDrawerLayout(MIN_PINNED_SIDEBAR_WIDTH, true, 276)
    expect(restored.canPin).toBe(true)
    expect(restored.effectivePinned).toBe(true)
    expect(MIN_PINNED_SIDEBAR_WIDTH - restored.effectiveWidth).toBeGreaterThanOrEqual(
      MIN_DIFF_PANE_WIDTH
    )
  })
})
