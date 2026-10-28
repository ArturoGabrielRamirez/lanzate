/**
 * Get Variant Prices Data Tests
 *
 * getVariantPricesData is the list-price source for both the POS transaction and
 * the storefront order. These tests verify it always returns the regular `price`,
 * ignoring any legacy `promotionalPrice` still stored in the DB (campaigns are the
 * only way to discount a product now).
 */

import { Prisma } from '@prisma/client'
import { describe, expect, it } from 'bun:test'

import type { PrismaTransactionClient } from '@/features/global/types'
import { getVariantPricesData } from '@/features/sales/data/get-variant-prices.data'

const { Decimal } = Prisma

function fakeTx(variants: Array<{ id: string; price: Prisma.Decimal; promotionalPrice?: Prisma.Decimal | null }>) {
  return {
    productVariant: {
      findMany: async () => variants,
    },
  } as unknown as PrismaTransactionClient
}

describe('getVariantPricesData', () => {
  it('returns the regular price even when a promotional price is stored', async () => {
    const tx = fakeTx([{ id: 'v1', price: new Decimal(100), promotionalPrice: new Decimal(75) }])

    const prices = await getVariantPricesData(['v1'], 'store-1', tx)

    expect(prices.get('v1')?.toNumber()).toBe(100)
  })

  it('returns the regular price when there is no promotional price', async () => {
    const tx = fakeTx([{ id: 'v1', price: new Decimal(250), promotionalPrice: null }])

    const prices = await getVariantPricesData(['v1'], 'store-1', tx)

    expect(prices.get('v1')?.toNumber()).toBe(250)
  })

  it('throws when a variant is missing', async () => {
    const tx = fakeTx([{ id: 'v1', price: new Decimal(100) }])

    await expect(getVariantPricesData(['v1', 'v2'], 'store-1', tx)).rejects.toThrow('Variants not found: v2')
  })
})
