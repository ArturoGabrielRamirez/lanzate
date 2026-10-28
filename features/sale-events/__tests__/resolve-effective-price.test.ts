/**
 * Effective Price Rule Tests
 *
 * computeEffectivePrice is the single price rule used by every place that shows
 * or charges a campaign price (POS cart, storefront grid/detail/checkout/order):
 * final price = the cheapest between the list price and the best running campaign,
 * never above the list price, never below 0, rounded to cents per unit.
 *
 * resolveEffectivePricesBatch is the only service that feeds it with DB data;
 * these tests use a fake client to verify it never resolves another store's variant.
 */

import { Prisma } from '@prisma/client'
import { describe, expect, it } from 'bun:test'

import type { PrismaTransactionClient } from '@/features/global/types'
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import type { RunningEventForPricing } from '@/features/sale-events/types'
import { computeEffectivePrice } from '@/features/sale-events/utils/compute-effective-price'

const { Decimal } = Prisma

const NOW = new Date('2026-10-25T12:00:00Z')
const PRODUCT_ID = 'product-1'
const VARIANT_ID = 'variant-1'
const SIBLING_VARIANT_ID = 'variant-2'

function makeEvent(overrides: Partial<RunningEventForPricing> = {}): RunningEventForPricing {
  return {
    id: 'event-1',
    name: 'Promo',
    discountType: 'PERCENTAGE',
    value: new Decimal(20),
    scope: 'ALL_STORE',
    status: 'ACTIVE',
    startAt: new Date('2026-10-01T00:00:00Z'),
    endAt: null,
    storeId: 'store-1',
    bundleId: null,
    createdAt: new Date('2026-10-01T00:00:00Z'),
    updatedAt: new Date('2026-10-01T00:00:00Z'),
    saleEventProducts: [],
    saleEventVariants: [],
    ...overrides,
  }
}

function compute(listPrice: number, events: RunningEventForPricing[], extra: { allowPromotions?: boolean; at?: Date; variantId?: string } = {}) {
  return computeEffectivePrice({
    listPrice,
    productId: PRODUCT_ID,
    variantId: extra.variantId ?? VARIANT_ID,
    allowPromotions: extra.allowPromotions ?? true,
    events,
    at: extra.at ?? NOW,
  })
}

describe('computeEffectivePrice', () => {
  it('returns the list price when there are no campaigns', () => {
    expect(compute(1000, [])).toEqual({ listPrice: 1000, effectivePrice: 1000, eventName: null, saleEventId: null })
  })

  it('ignores campaigns when the product does not allow promotions', () => {
    const result = compute(1000, [makeEvent()], { allowPromotions: false })
    expect(result.effectivePrice).toBe(1000)
    expect(result.eventName).toBeNull()
  })

  it('applies a percentage campaign', () => {
    const result = compute(1000, [makeEvent({ id: 'e-20', name: 'Finde 20%' })])
    expect(result).toEqual({ listPrice: 1000, effectivePrice: 800, eventName: 'Finde 20%', saleEventId: 'e-20' })
  })

  it('rounds a percentage price to cents', () => {
    const result = compute(333.33, [makeEvent({ value: new Decimal(15) })])
    expect(result.effectivePrice).toBe(283.33)
  })

  it('allows a 100% campaign (free product)', () => {
    expect(compute(1000, [makeEvent({ value: new Decimal(100) })]).effectivePrice).toBe(0)
  })

  it('applies a fixed price lower than the list price', () => {
    const result = compute(1000, [makeEvent({ discountType: 'FIXED_PRICE', value: new Decimal(500) })])
    expect(result.effectivePrice).toBe(500)
  })

  it('discards a fixed price higher than the list price', () => {
    const result = compute(300, [makeEvent({ discountType: 'FIXED_PRICE', value: new Decimal(500) })])
    expect(result).toEqual({ listPrice: 300, effectivePrice: 300, eventName: null, saleEventId: null })
  })

  it('discards a fixed price equal to the list price', () => {
    const result = compute(500, [makeEvent({ discountType: 'FIXED_PRICE', value: new Decimal(500) })])
    expect(result.eventName).toBeNull()
  })

  it('picks the cheapest of two campaigns', () => {
    const result = compute(1000, [
      makeEvent({ id: 'e-10', name: '10%', value: new Decimal(10) }),
      makeEvent({ id: 'e-30', name: '30%', value: new Decimal(30) }),
    ])
    expect(result.effectivePrice).toBe(700)
    expect(result.saleEventId).toBe('e-30')
  })

  it('breaks a tie by the campaign that ends first', () => {
    const result = compute(1000, [
      makeEvent({ id: 'no-end', name: 'Sin fin', endAt: null }),
      makeEvent({ id: 'ends-later', name: 'Termina tarde', endAt: new Date('2026-12-01T00:00:00Z') }),
      makeEvent({ id: 'ends-soon', name: 'Termina pronto', endAt: new Date('2026-11-01T00:00:00Z') }),
    ])
    expect(result.saleEventId).toBe('ends-soon')
  })

  it('breaks a full tie by the campaign created first', () => {
    const result = compute(1000, [
      makeEvent({ id: 'newer', createdAt: new Date('2026-10-10T00:00:00Z') }),
      makeEvent({ id: 'older', createdAt: new Date('2026-10-05T00:00:00Z') }),
    ])
    expect(result.saleEventId).toBe('older')
  })

  it('applies a specific-products campaign only to listed products', () => {
    const targeted = makeEvent({ scope: 'SPECIFIC_PRODUCTS', saleEventProducts: [{ productId: PRODUCT_ID }] })
    const other = makeEvent({ scope: 'SPECIFIC_PRODUCTS', saleEventProducts: [{ productId: 'product-2' }] })
    expect(compute(1000, [targeted]).effectivePrice).toBe(800)
    expect(compute(1000, [other]).effectivePrice).toBe(1000)
  })

  it('applies a campaign with picked variants only to those variants (point 10)', () => {
    const rojoM = makeEvent({ scope: 'SPECIFIC_PRODUCTS', saleEventVariants: [{ variantId: VARIANT_ID }] })
    expect(compute(1000, [rojoM]).effectivePrice).toBe(800)
    expect(compute(1000, [rojoM], { variantId: SIBLING_VARIANT_ID }).effectivePrice).toBe(1000)
  })

  it('applies a whole-product campaign to every variant, including new ones', () => {
    const whole = makeEvent({ scope: 'SPECIFIC_PRODUCTS', saleEventProducts: [{ productId: PRODUCT_ID }] })
    expect(compute(1000, [whole]).effectivePrice).toBe(800)
    expect(compute(1000, [whole], { variantId: 'variant-created-later' }).effectivePrice).toBe(800)
  })

  it('picks the cheapest between a whole-product and a variant campaign', () => {
    const whole10 = makeEvent({ id: 'whole', name: 'Remera 10%', value: new Decimal(10), scope: 'SPECIFIC_PRODUCTS', saleEventProducts: [{ productId: PRODUCT_ID }] })
    const rojo20 = makeEvent({ id: 'rojo', name: 'Rojo 20%', scope: 'SPECIFIC_PRODUCTS', saleEventVariants: [{ variantId: VARIANT_ID }] })

    const picked = compute(1000, [whole10, rojo20])
    expect(picked.effectivePrice).toBe(800)
    expect(picked.saleEventId).toBe('rojo')

    const sibling = compute(1000, [whole10, rojo20], { variantId: SIBLING_VARIANT_ID })
    expect(sibling.effectivePrice).toBe(900)
    expect(sibling.saleEventId).toBe('whole')
  })

  it('does not apply a variant campaign to another product that shares nothing', () => {
    const other = makeEvent({ scope: 'SPECIFIC_PRODUCTS', saleEventVariants: [{ variantId: 'variant-of-product-2' }] })
    expect(compute(1000, [other]).effectivePrice).toBe(1000)
  })

  it('ignores paused, not-yet-started and ended campaigns', () => {
    const result = compute(1000, [
      makeEvent({ status: 'PAUSED' }),
      makeEvent({ startAt: new Date('2026-11-01T00:00:00Z') }),
      makeEvent({ endAt: new Date('2026-10-20T00:00:00Z') }),
    ])
    expect(result.effectivePrice).toBe(1000)
  })

  it('treats a campaign that ends exactly at `at` as ended', () => {
    const result = compute(1000, [makeEvent({ endAt: NOW })])
    expect(result.effectivePrice).toBe(1000)
  })

  it('evaluates campaigns at a past moment when `at` is given', () => {
    const ended = makeEvent({ endAt: new Date('2026-10-24T23:59:59Z') })
    expect(compute(1000, [ended]).effectivePrice).toBe(1000)
    expect(compute(1000, [ended], { at: new Date('2026-10-24T23:58:00Z') }).effectivePrice).toBe(800)
  })

  it('ignores combo campaigns', () => {
    const combo = makeEvent({ discountType: 'COMBO_PRICE', value: new Decimal(10), scope: 'SPECIFIC_PRODUCTS', saleEventProducts: [{ productId: PRODUCT_ID }] })
    expect(compute(1000, [combo]).effectivePrice).toBe(1000)
  })
})

describe('resolveEffectivePricesBatch', () => {
  function fakeTx(variants: Array<{ id: string; storeId: string; price: number; allowPromotions?: boolean }>, events: RunningEventForPricing[]) {
    return {
      productVariant: {
        findMany: async ({ where }: { where: { id: { in: string[] }; product: { storeId: string } } }) =>
          variants
            .filter((v) => where.id.in.includes(v.id) && v.storeId === where.product.storeId)
            .map((v) => ({ id: v.id, price: new Decimal(v.price), product: { allowPromotions: v.allowPromotions ?? true } })),
      },
      saleEvent: {
        findMany: async () => events,
      },
    } as unknown as PrismaTransactionClient
  }

  it('resolves only variants that belong to the store', async () => {
    const tx = fakeTx(
      [
        { id: 'mine', storeId: 'store-1', price: 1000 },
        { id: 'foreign', storeId: 'store-2', price: 1000 },
      ],
      [makeEvent()],
    )

    const result = await resolveEffectivePricesBatch(
      [
        { variantId: 'mine', productId: PRODUCT_ID },
        { variantId: 'foreign', productId: 'product-9' },
      ],
      'store-1',
      { tx, at: NOW },
    )

    expect(result.get('mine')?.effectivePrice).toBe(800)
    expect(result.has('foreign')).toBe(false)
  })
})
