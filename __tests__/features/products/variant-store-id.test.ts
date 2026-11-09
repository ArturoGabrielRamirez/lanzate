/**
 * Every path that creates a variant gives it its product's store
 * (agent-os/audits/sales-bajo-sku-per-store.md)
 *
 * The SKU is unique per store (`@@unique([storeId, sku])`), so a variant
 * carries the store of its product. The four paths that create variants —
 * create product, a new variant in the edit form, duplicate product and
 * Lanzatito — must set it; the field is required in Prisma, these tests pin
 * which store each one uses.
 *
 * No database: `@/lib/prisma` is mocked and the transaction is a fake that
 * records every `productVariant.create`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const STORE_ID = 'store-1'
const PRODUCT_ID = 'product-1'

let variantCreates: Record<string, unknown>[] = []

function answer(model: string, method: string, args: { data?: Record<string, unknown> } | undefined): unknown {
  const key = `${model}.${method}`
  if (key === 'productVariant.create') {
    variantCreates.push(args?.data ?? {})
    return { id: `variant-${variantCreates.length}`, trackInventory: true, ...args?.data }
  }
  if (key === 'product.create') return { id: PRODUCT_ID, name: 'Remera', storeId: STORE_ID }
  if (key === 'product.findUnique' || key === 'product.findUniqueOrThrow') return { storeId: STORE_ID, tracksExpiry: false }
  if (key === 'productAttribute.create') return { id: 'attribute-1', values: [] }
  if (method === 'findMany') return []
  if (method === 'findFirst') return null
  return { count: 0 }
}

const fakeTx = new Proxy(
  {},
  {
    get(_target, model: string) {
      if (model === '$queryRaw' || model === '$executeRaw') {
        return async () => (model === '$queryRaw' ? [{ deleted_at: null }] : 1)
      }
      return new Proxy(
        {},
        {
          get(_inner, method: string) {
            return async (args?: { data?: Record<string, unknown> }) => answer(model, method, args)
          },
        },
      )
    },
  },
)

const original = {
  id: 'original-product',
  storeId: STORE_ID,
  name: 'Remera',
  slug: 'remera',
  description: null,
  brand: null,
  isDigital: false,
  allowPromotions: true,
  trackInventory: true,
  seoTitle: null,
  seoDescription: null,
  urlSlug: null,
  ogImageUrl: null,
  attributes: [],
  images: [],
  digitalProduct: null,
  physicalProduct: null,
  variants: [
    { id: 'original-variant', sku: 'REMERA-M', price: 1000, cost: null, barcode: null, trackInventory: true, attributeValues: [], inventory: [] },
  ],
}

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakeTx),
    product: {
      // duplicate reads the original; create/update re-read the saved product at the end
      findUnique: async (args: { where: { id: string } }) =>
        args.where.id === original.id ? original : { id: PRODUCT_ID, variants: [], images: [], attributes: [] },
    },
  },
}))

const { createFullProductData } = await import('@/features/products/data/create-full-product.data')
const { updateFullProductData } = await import('@/features/products/data/update-full-product.data')
const { duplicateFullProductData } = await import('@/features/products/data/duplicate-full-product.data')
const { createProductFromAiData } = await import('@/features/ai-assistant/data/create-product-from-ai.data')

beforeEach(() => {
  variantCreates = []
})

describe('variants take their product\'s store', () => {
  it('create product: every variant gets the store of the input', async () => {
    await createFullProductData({
      storeId: STORE_ID,
      basicInfo: { name: 'Remera', slug: 'remera' },
      variants: [{ sku: 'REMERA-S', price: 1000 }, { sku: 'REMERA-M', price: 1000 }],
    } as never)

    expect(variantCreates).toHaveLength(2)
    expect(variantCreates.map((data) => data.storeId)).toEqual([STORE_ID, STORE_ID])
  })

  it('edit form: a new variant gets the product\'s store', async () => {
    await updateFullProductData(PRODUCT_ID, { variants: [{ sku: 'REMERA-L', price: 1000 }], keptVariantIds: [] } as never)

    expect(variantCreates).toHaveLength(1)
    expect(variantCreates[0]).toMatchObject({ sku: 'REMERA-L', productId: PRODUCT_ID, storeId: STORE_ID })
  })

  it('duplicate product: the copy\'s variants stay in the same store', async () => {
    await duplicateFullProductData(original.id, STORE_ID)

    expect(variantCreates).toHaveLength(1)
    expect(variantCreates[0]).toMatchObject({ sku: 'REMERA-M-copia', storeId: STORE_ID })
  })

  it('Lanzatito: its default variant gets the store of the input', async () => {
    await createProductFromAiData({ storeId: STORE_ID, name: 'Taza', price: 500, stock: 3 } as never)

    expect(variantCreates).toHaveLength(1)
    expect(variantCreates[0]).toMatchObject({ productId: PRODUCT_ID, storeId: STORE_ID })
  })
})
