/**
 * Checkout Branch Selection Tests (M27)
 *
 * When the checkout reloads its branch list, it keeps the buyer's branch and
 * fulfillment type while they're still offered, and only reports a change
 * when something the buyer had chosen had to be replaced.
 */

import { describe, expect, it } from 'bun:test'

import type { StorefrontBranch } from '@/features/storefront/types/storefront-branches.types'
import { resolveCheckoutBranchSelection } from '@/features/storefront/utils/resolve-checkout-branch-selection'

function branch(overrides: Partial<StorefrontBranch> = {}): StorefrontBranch {
  return { branchId: 'b1', name: 'Centro', fulfillmentTypes: ['PICKUP', 'DELIVERY'], disabled: false, deliveryFlatRate: null, deliveryFreeAbove: null, ...overrides }
}

const none = { branchId: null, fulfillmentType: null }

describe('resolveCheckoutBranchSelection', () => {
  it('first load picks the first enabled branch and its first fulfillment type', () => {
    const branches = [branch({ branchId: 'b0', disabled: true }), branch({ branchId: 'b1' })]
    expect(resolveCheckoutBranchSelection(branches, none)).toEqual({ branchId: 'b1', fulfillmentType: 'PICKUP', changed: false })
  })

  it('keeps a selection that is still offered', () => {
    const branches = [branch({ branchId: 'b1' }), branch({ branchId: 'b2' })]
    expect(resolveCheckoutBranchSelection(branches, { branchId: 'b2', fulfillmentType: 'DELIVERY' }))
      .toEqual({ branchId: 'b2', fulfillmentType: 'DELIVERY', changed: false })
  })

  it('keeps a chosen branch with no fulfillment yet, filling in the first type without a notice', () => {
    expect(resolveCheckoutBranchSelection([branch({ branchId: 'b2' })], { branchId: 'b2', fulfillmentType: null }))
      .toEqual({ branchId: 'b2', fulfillmentType: 'PICKUP', changed: false })
  })

  it('switches the fulfillment type when the branch no longer offers it', () => {
    const branches = [branch({ branchId: 'b2', fulfillmentTypes: ['PICKUP'] })]
    expect(resolveCheckoutBranchSelection(branches, { branchId: 'b2', fulfillmentType: 'DELIVERY' }))
      .toEqual({ branchId: 'b2', fulfillmentType: 'PICKUP', changed: true })
  })

  it('falls back to the first enabled branch when the chosen one is now disabled', () => {
    const branches = [branch({ branchId: 'b1' }), branch({ branchId: 'b2', disabled: true })]
    expect(resolveCheckoutBranchSelection(branches, { branchId: 'b2', fulfillmentType: 'DELIVERY' }))
      .toEqual({ branchId: 'b1', fulfillmentType: 'DELIVERY', changed: true })
  })

  it('returns no selection when every branch is disabled', () => {
    const branches = [branch({ disabled: true })]
    expect(resolveCheckoutBranchSelection(branches, none)).toEqual({ branchId: null, fulfillmentType: null, changed: false })
    expect(resolveCheckoutBranchSelection(branches, { branchId: 'b1', fulfillmentType: 'PICKUP' }))
      .toEqual({ branchId: null, fulfillmentType: null, changed: true })
  })
})
