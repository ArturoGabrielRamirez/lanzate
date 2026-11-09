/**
 * Storefront helpers for digital products (sales-digital-delivery-plan.md, fase 6)
 *
 * - getStorefrontMaxPerOrder: a digital product is capped at 1, a tracked one
 *   at its largest branch, an unlimited physical one not at all.
 * - buildOrderDownloads: one row per digital line — a link once released,
 *   pending before, revoked after (line given back or the whole delivery).
 */
import { describe, expect, it } from 'bun:test'

import { buildOrderDownloads } from '@/features/storefront/orders/utils/build-order-downloads'
import { getStorefrontMaxPerOrder } from '@/features/storefront/utils/storefront-max-per-order'

describe('getStorefrontMaxPerOrder', () => {
  it('caps a digital product at one', () => {
    expect(getStorefrontMaxPerOrder({ tracked: false, isDigital: true })).toBe(1)
    expect(getStorefrontMaxPerOrder({ tracked: true, total: 9, maxPerOrder: 5, lowStockThreshold: 0, isDigital: true })).toBe(1)
  })

  it('keeps the stock cap of a physical product, none when unlimited', () => {
    expect(getStorefrontMaxPerOrder({ tracked: true, total: 9, maxPerOrder: 5, lowStockThreshold: 0 })).toBe(5)
    expect(getStorefrontMaxPerOrder({ tracked: false })).toBeNull()
    expect(getStorefrontMaxPerOrder(undefined)).toBeNull()
    expect(getStorefrontMaxPerOrder(null)).toBeNull()
  })
})

describe('buildOrderDownloads', () => {
  const item = (id: string, overrides: Partial<{ isDigitalSnapshot: boolean; fulfillmentId: string; variantNameSnapshot: string | null }> = {}) => ({
    id,
    productNameSnapshot: `Producto ${id}`,
    variantNameSnapshot: null,
    isDigitalSnapshot: true,
    fulfillmentId: 'f-digital',
    ...overrides,
  })
  const digital = (overrides: Partial<{ digitalStatus: 'PENDING' | 'AVAILABLE' | 'REVOKED'; digitalGrants: { orderItemId: string; token: string; revokedAt: Date | null }[] }> = {}) => ({
    id: 'f-digital',
    type: 'DIGITAL' as const,
    digitalStatus: 'AVAILABLE' as const,
    digitalGrants: [] as { orderItemId: string; token: string; revokedAt: Date | null }[],
    ...overrides,
  })

  it('skips physical lines', () => {
    expect(buildOrderDownloads([item('mug', { isDigitalSnapshot: false, fulfillmentId: 'f-pickup' })], [], 'libros')).toEqual([])
  })

  it('links a released line to the store download page', () => {
    const rows = buildOrderDownloads(
      [item('a', { variantNameSnapshot: 'EPUB' })],
      [digital({ digitalGrants: [{ orderItemId: 'a', token: 'tok', revokedAt: null }] })],
      'libros',
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].state).toBe('AVAILABLE')
    expect(rows[0].productName).toBe('Producto a — EPUB')
    expect(rows[0].url).toEndWith('/s/libros/descargas/tok')
  })

  it('says pending before the release', () => {
    expect(buildOrderDownloads([item('a')], [digital({ digitalStatus: 'PENDING' })], 'libros')[0]).toEqual({
      productName: 'Producto a',
      state: 'PENDING',
      url: null,
    })
  })

  it('says revoked for a line given back or a revoked delivery', () => {
    const lineBack = buildOrderDownloads(
      [item('a'), item('b')],
      [digital({ digitalGrants: [{ orderItemId: 'a', token: 't1', revokedAt: new Date() }, { orderItemId: 'b', token: 't2', revokedAt: null }] })],
      'libros',
    )
    expect(lineBack.map((row) => row.state)).toEqual(['REVOKED', 'AVAILABLE'])

    const allRevoked = buildOrderDownloads([item('a')], [digital({ digitalStatus: 'REVOKED' })], 'libros')
    expect(allRevoked[0].state).toBe('REVOKED')
  })
})
