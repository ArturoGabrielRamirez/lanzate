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
    combinable: false,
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
    expect(compute(1000, [])).toEqual({ listPrice: 1000, effectivePrice: 1000, eventName: null, saleEventIds: [], appliedEvents: [] })
  })

  it('ignores campaigns when the product does not allow promotions', () => {
    const result = compute(1000, [makeEvent()], { allowPromotions: false })
    expect(result.effectivePrice).toBe(1000)
    expect(result.eventName).toBeNull()
  })

  it('applies a percentage campaign', () => {
    const result = compute(1000, [makeEvent({ id: 'e-20', name: 'Finde 20%' })])
    expect(result).toEqual({ listPrice: 1000, effectivePrice: 800, eventName: 'Finde 20%', saleEventIds: ['e-20'], appliedEvents: [{ id: 'e-20', name: 'Finde 20%' }] })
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
    expect(result).toEqual({ listPrice: 300, effectivePrice: 300, eventName: null, saleEventIds: [], appliedEvents: [] })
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
    expect(result.saleEventIds).toEqual(['e-30'])
  })

  it('breaks a tie by the campaign that ends first', () => {
    const result = compute(1000, [
      makeEvent({ id: 'no-end', name: 'Sin fin', endAt: null }),
      makeEvent({ id: 'ends-later', name: 'Termina tarde', endAt: new Date('2026-12-01T00:00:00Z') }),
      makeEvent({ id: 'ends-soon', name: 'Termina pronto', endAt: new Date('2026-11-01T00:00:00Z') }),
    ])
    expect(result.saleEventIds).toEqual(['ends-soon'])
  })

  it('breaks a full tie by the campaign created first', () => {
    const result = compute(1000, [
      makeEvent({ id: 'newer', createdAt: new Date('2026-10-10T00:00:00Z') }),
      makeEvent({ id: 'older', createdAt: new Date('2026-10-05T00:00:00Z') }),
    ])
    expect(result.saleEventIds).toEqual(['older'])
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
    expect(picked.saleEventIds).toEqual(['rojo'])

    const sibling = compute(1000, [whole10, rojo20], { variantId: SIBLING_VARIANT_ID })
    expect(sibling.effectivePrice).toBe(900)
    expect(sibling.saleEventIds).toEqual(['whole'])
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

describe('computeEffectivePrice — combinable campaigns (D1)', () => {
  const store10 = (overrides: Partial<RunningEventForPricing> = {}) =>
    makeEvent({ id: 'store-10', name: 'Tienda 10%', value: new Decimal(10), combinable: true, ...overrides })
  const product20 = (overrides: Partial<RunningEventForPricing> = {}) =>
    makeEvent({
      id: 'product-20',
      name: 'Remera 20%',
      value: new Decimal(20),
      scope: 'SPECIFIC_PRODUCTS',
      saleEventProducts: [{ productId: PRODUCT_ID }],
      combinable: true,
      createdAt: new Date('2026-10-02T00:00:00Z'),
      ...overrides,
    })

  it('chains two combinable percentages', () => {
    const result = compute(10000, [store10(), product20()])
    expect(result).toEqual({
      listPrice: 10000,
      effectivePrice: 7200,
      eventName: 'Tienda 10% + Remera 20%',
      saleEventIds: ['store-10', 'product-20'],
      appliedEvents: [
        { id: 'store-10', name: 'Tienda 10%' },
        { id: 'product-20', name: 'Remera 20%' },
      ],
    })
  })

  it('keeps the best single campaign when only one of them is combinable', () => {
    const result = compute(10000, [store10(), product20({ combinable: false })])
    expect(result.effectivePrice).toBe(8000)
    expect(result.saleEventIds).toEqual(['product-20'])
    expect(result.eventName).toBe('Remera 20%')
  })

  it('a single combinable campaign behaves like a normal one', () => {
    const result = compute(10000, [product20()])
    expect(result.effectivePrice).toBe(8000)
    expect(result.saleEventIds).toEqual(['product-20'])
  })

  it('picks the cheapest between the chain and a non-combinable campaign', () => {
    const big = makeEvent({ id: 'big-35', name: 'Liquidación 35%', value: new Decimal(35) })
    // chain 10% + 20% = 7200; single 35% = 6500 → the single one wins
    expect(compute(10000, [store10(), product20(), big]).saleEventIds).toEqual(['big-35'])
    // single 25% = 7500 → the chain wins
    const smaller = makeEvent({ id: 'mid-25', value: new Decimal(25) })
    expect(compute(10000, [store10(), product20(), smaller]).effectivePrice).toBe(7200)
  })

  it('a tie between the chain and a single campaign goes to the single one', () => {
    const exact = makeEvent({ id: 'exact-28', name: 'Exacto 28%', value: new Decimal(28) })
    const result = compute(10000, [store10(), product20(), exact])
    expect(result.effectivePrice).toBe(7200)
    expect(result.saleEventIds).toEqual(['exact-28'])
  })

  it('chains three combinable campaigns and never goes below 0', () => {
    const fifty = (id: string) => makeEvent({ id, value: new Decimal(50), combinable: true })
    expect(compute(10000, [fifty('a'), fifty('b'), fifty('c')]).effectivePrice).toBe(1250)
    const hundred = makeEvent({ id: 'free', value: new Decimal(100), combinable: true })
    expect(compute(10000, [fifty('a'), hundred]).effectivePrice).toBe(0)
  })

  it('rounds the chain to cents once, at the end', () => {
    // 12.35 × 0.85 × 0.85 = 8.9228… → 8.92 (rounding each step would give 8.93)
    const a = makeEvent({ id: 'a', value: new Decimal(15), combinable: true })
    const b = makeEvent({ id: 'b', value: new Decimal(15), combinable: true })
    expect(compute(12.35, [a, b]).effectivePrice).toBe(8.92)
  })

  it('never chains a fixed price, even if it was saved as combinable', () => {
    const fixed = makeEvent({ id: 'fixed', name: 'Precio $8.500', discountType: 'FIXED_PRICE', value: new Decimal(8500), combinable: true })
    // a chain would give 10000 × 0.9 → 8500 × 0.9 = 7650; the fixed price alone wins
    const result = compute(10000, [store10(), fixed])
    expect(result.effectivePrice).toBe(8500)
    expect(result.saleEventIds).toEqual(['fixed'])
  })

  it('leaves paused or ended combinable campaigns out of the chain', () => {
    expect(compute(10000, [store10(), product20({ status: 'PAUSED' })]).effectivePrice).toBe(9000)
    expect(compute(10000, [store10({ endAt: new Date('2026-10-20T00:00:00Z') }), product20()]).effectivePrice).toBe(8000)
  })

  it('leaves combinable campaigns that do not target the variant out of the chain', () => {
    const otherProduct = product20({ saleEventProducts: [{ productId: 'product-2' }] })
    expect(compute(10000, [store10(), otherProduct]).effectivePrice).toBe(9000)
  })

  it('ignores combinable campaigns when the product does not allow promotions', () => {
    expect(compute(10000, [store10(), product20()], { allowPromotions: false }).effectivePrice).toBe(10000)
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
