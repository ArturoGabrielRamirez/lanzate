/**
 * POS Pricing Actions — Auth Tests
 *
 * The cart preview and the search price lookup expose store prices and
 * campaign data, and discarding an offline sale is a privileged action; all
 * must reject callers without a session.
 */

import { describe, expect, it, mock } from 'bun:test'

mock.module('@/features/auth/utils', () => ({
  requireAuth: mock(async () => {
    throw new Error('Not authenticated')
  }),
}))

describe('POS pricing actions without a session', () => {
  it('previewPosCartAction returns an error', async () => {
    const { previewPosCartAction } = await import('@/features/sales/actions/preview-pos-cart.action')
    const result = await previewPosCartAction({
      storeId: 'store-1',
      branchId: 'branch-1',
      items: [{ variantId: 'v1', productId: 'p1', quantity: 1 }],
      fulfillmentType: 'PICKUP',
      checkoutMode: 'PAID',
    })
    expect(result.hasError).toBe(true)
  })

  it('getPosVariantPricesAction returns an error', async () => {
    const { getPosVariantPricesAction } = await import('@/features/sales/actions/get-pos-variant-prices.action')
    const result = await getPosVariantPricesAction({ storeId: 'store-1', items: [{ variantId: 'v1', productId: 'p1' }] })
    expect(result.hasError).toBe(true)
  })

  it('discardOfflineSaleAction returns an error', async () => {
    const { discardOfflineSaleAction } = await import('@/features/sales/actions/discard-offline-sale.action')
    const result = await discardOfflineSaleAction({
      storeId: 'store-1',
      clientReferenceId: 'ref-1',
      queuedAt: '2026-10-26T10:00:00Z',
      total: 1000,
      items: [],
      payments: [],
      error: null,
    })
    expect(result.hasError).toBe(true)
  })
})
