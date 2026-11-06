/**
 * POS modes per branch (sales-full-audit-2026-10-28.md, M25)
 *
 * PICKUP at the POS's own branch is the counter sale: every branch can do it,
 * whatever its "Retiro" switch (which is about orders picked up later).
 */
import { describe, expect, it } from 'vitest'

import { resolveBranchFulfillmentOptions } from '@/features/sales/utils/resolve-branch-fulfillment-options'

describe('resolveBranchFulfillmentOptions', () => {
  it('a branch with delivery only still sells at the counter', () => {
    const options = resolveBranchFulfillmentOptions({ supportsDelivery: true }, 'PICKUP', 'PICKUP')

    expect(options.allowedModes).toEqual(['PICKUP', 'DELIVERY'])
    expect(options.resolvedFulfillmentType).toBe('PICKUP')
    expect(options.isBlocked).toBe(false)
  })

  it('a branch without delivery offers only the counter', () => {
    const options = resolveBranchFulfillmentOptions({ supportsDelivery: false }, 'DELIVERY', 'DELIVERY')

    expect(options.allowedModes).toEqual(['PICKUP'])
    expect(options.resolvedFulfillmentType).toBe('PICKUP')
    expect(options.isBlocked).toBe(false)
  })
})
