/**
 * Campaigns by Variant — Integration Tests (point 10)
 *
 * Runs against the dev DB (like the point 4 and 6 pricing tests) to verify a
 * "specific products" campaign can target picked variants:
 * - saving: targets must belong to the store, a product can't be whole and
 *   picked at once, and editing another store's campaign leaves it untouched;
 * - editing replaces the targets atomically;
 * - pricing: a "Rojo / M" campaign prices Rojo / M and not its sibling, in the
 *   resolver, the POS sale and the storefront order (lineCampaigns only on that line);
 * - the "has expired products" flag looks only at the picked variants' batches.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { SALE_EVENT_ERROR_MESSAGES } from '@/features/sale-events/constants/messages'
import { createSaleEventData } from '@/features/sale-events/data/create-sale-event.data'
import { getSaleEventsData } from '@/features/sale-events/data/get-sale-events.data'
import { updateSaleEventData } from '@/features/sale-events/data/update-sale-event.data'
import type { CreateSaleEventInput } from '@/features/sale-events/schemas'
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { validateSaleEventTargetsService } from '@/features/sale-events/services/validate-sale-event-targets.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

// Each test hits a remote Supabase DB with many queries.
setDefaultTimeout(60000)

const OWNER_EMAIL = 'variant-campaigns-test@example.com'
const OTHER_OWNER_EMAIL = 'variant-campaigns-other@example.com'

let userId: string
let storeId: string
let branchId: string
let remeraId: string
let rojoM: string
let azulM: string
let tazaId: string
let tazaVariant: string
let otherStoreId: string
let foreignProductId: string
let foreignVariantId: string

async function cleanup(email: string) {
  const where = { order: { store: { owner: { email } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.saleEvent.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.productBatch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

async function createStore(email: string, suffix: string) {
  const user = await prisma.user.create({ data: { email, username: `vcamp-${suffix}`, supabaseId: `vcamp-${suffix}` } })
  const store = await prisma.store.create({ data: { name: `VCamp ${suffix}`, subdomain: `vcamp-${suffix}`, ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  return { user, store, branch }
}

async function createProduct(storeIdArg: string, name: string, skus: string[]) {
  const product = await prisma.product.create({
    data: { name, slug: name.toLowerCase().replace(/\s+/g, '-'), storeId: storeIdArg, trackInventory: false, status: 'ACTIVE' },
  })
  const variants = []
  for (const sku of skus) {
    variants.push(await prisma.productVariant.create({ data: { sku, price: 1000, productId: product.id, storeId: product.storeId } }))
  }
  return { product, variants }
}

function campaign(overrides: Partial<CreateSaleEventInput> = {}): CreateSaleEventInput {
  return {
    name: 'Rojo 20%',
    discountType: 'PERCENTAGE',
    value: 20,
    scope: 'SPECIFIC_PRODUCTS',
    startAt: new Date(Date.now() - 3600_000),
    endAt: null,
    productIds: [],
    variantIds: [rojoM],
    ...overrides,
  } as CreateSaleEventInput
}

async function targetsOf(id: string) {
  const [products, variants] = await Promise.all([
    prisma.saleEventProduct.findMany({ where: { saleEventId: id }, select: { productId: true } }),
    prisma.saleEventVariant.findMany({ where: { saleEventId: id }, select: { variantId: true } }),
  ])
  return {
    productIds: products.map((p) => p.productId).sort(),
    variantIds: variants.map((v) => v.variantId).sort(),
  }
}

async function expectThrows(promise: Promise<unknown>, message: string) {
  try {
    await promise
  } catch (error) {
    expect((error as Error).message).toBe(message)
    return
  }
  throw new Error(`Expected error ${message}`)
}

beforeAll(async () => {
  await cleanup(OWNER_EMAIL)
  await cleanup(OTHER_OWNER_EMAIL)

  const mine = await createStore(OWNER_EMAIL, 'mine')
  userId = mine.user.id
  storeId = mine.store.id
  branchId = mine.branch.id
  const remera = await createProduct(storeId, 'Remera VCamp', ['VC-ROJO-M', 'VC-AZUL-M'])
  remeraId = remera.product.id
  rojoM = remera.variants[0].id
  azulM = remera.variants[1].id
  const taza = await createProduct(storeId, 'Taza VCamp', ['VC-TAZA'])
  tazaId = taza.product.id
  tazaVariant = taza.variants[0].id

  const other = await createStore(OTHER_OWNER_EMAIL, 'other')
  otherStoreId = other.store.id
  const foreign = await createProduct(otherStoreId, 'Ajeno VCamp', ['VC-AJENO'])
  foreignProductId = foreign.product.id
  foreignVariantId = foreign.variants[0].id
})

afterAll(async () => {
  await cleanup(OWNER_EMAIL)
  await cleanup(OTHER_OWNER_EMAIL)
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId: { in: [storeId, otherStoreId] } } })
  await prisma.productBatch.deleteMany({ where: { storeId } })
  await prisma.productVariant.updateMany({ where: { id: { in: [rojoM, azulM] } }, data: { deletedAt: null } })
})

describe('validateSaleEventTargetsService', () => {
  it('accepts products and variants of the store', async () => {
    const result = await validateSaleEventTargetsService(storeId, {
      scope: 'SPECIFIC_PRODUCTS',
      productIds: [tazaId],
      variantIds: [rojoM],
    })
    expect(result).toEqual({ productIds: [tazaId], variantIds: [rojoM] })
  })

  it('rejects a variant of another store', async () => {
    await expectThrows(
      validateSaleEventTargetsService(storeId, { scope: 'SPECIFIC_PRODUCTS', productIds: [], variantIds: [foreignVariantId] }),
      SALE_EVENT_ERROR_MESSAGES.INVALID_TARGETS,
    )
  })

  it('rejects a product of another store', async () => {
    await expectThrows(
      validateSaleEventTargetsService(storeId, { scope: 'SPECIFIC_PRODUCTS', productIds: [foreignProductId], variantIds: [] }),
      SALE_EVENT_ERROR_MESSAGES.INVALID_TARGETS,
    )
  })

  it('rejects an archived variant', async () => {
    await prisma.productVariant.update({ where: { id: azulM }, data: { deletedAt: new Date() } })
    await expectThrows(
      validateSaleEventTargetsService(storeId, { scope: 'SPECIFIC_PRODUCTS', productIds: [], variantIds: [azulM] }),
      SALE_EVENT_ERROR_MESSAGES.INVALID_TARGETS,
    )
  })

  it('rejects a product that is both whole and picked', async () => {
    await expectThrows(
      validateSaleEventTargetsService(storeId, { scope: 'SPECIFIC_PRODUCTS', productIds: [remeraId], variantIds: [rojoM] }),
      SALE_EVENT_ERROR_MESSAGES.TARGET_CONFLICT,
    )
  })

  it('drops targets for the whole store', async () => {
    const result = await validateSaleEventTargetsService(storeId, {
      scope: 'ALL_STORE',
      productIds: [foreignProductId],
      variantIds: [foreignVariantId],
    })
    expect(result).toEqual({ productIds: [], variantIds: [] })
  })
})

describe('create / update campaign targets', () => {
  it('saves picked variants', async () => {
    const event = await createSaleEventData(storeId, campaign({ productIds: [tazaId], variantIds: [rojoM] }))
    expect(await targetsOf(event.id)).toEqual({ productIds: [tazaId], variantIds: [rojoM] })
  })

  it('replaces whole product with picked variants on edit', async () => {
    const event = await createSaleEventData(storeId, campaign({ productIds: [remeraId], variantIds: [] }))
    await updateSaleEventData(event.id, storeId, campaign({ productIds: [], variantIds: [rojoM, azulM] }))
    expect(await targetsOf(event.id)).toEqual({ productIds: [], variantIds: [rojoM, azulM].sort() })
  })

  it('clears both lists when the scope becomes the whole store', async () => {
    const event = await createSaleEventData(storeId, campaign({ productIds: [tazaId], variantIds: [rojoM] }))
    await updateSaleEventData(event.id, storeId, campaign({ scope: 'ALL_STORE', productIds: [], variantIds: [] }))
    expect(await targetsOf(event.id)).toEqual({ productIds: [], variantIds: [] })
  })

  it('refuses to edit another store campaign and leaves its targets intact', async () => {
    const foreign = await createSaleEventData(otherStoreId, campaign({ productIds: [foreignProductId], variantIds: [] }))

    await expectThrows(
      updateSaleEventData(foreign.id, storeId, campaign({ productIds: [], variantIds: [rojoM] })),
      SALE_EVENT_ERROR_MESSAGES.NOT_FOUND,
    )

    expect(await targetsOf(foreign.id)).toEqual({ productIds: [foreignProductId], variantIds: [] })
    const saved = await prisma.saleEvent.findUniqueOrThrow({ where: { id: foreign.id } })
    expect(saved.storeId).toBe(otherStoreId)
  })
})

describe('pricing campaigns by variant', () => {
  it('resolves the picked variant only', async () => {
    await createSaleEventData(storeId, campaign())

    const prices = await resolveEffectivePricesBatch(
      [
        { variantId: rojoM, productId: remeraId },
        { variantId: azulM, productId: remeraId },
      ],
      storeId,
    )

    expect(prices.get(rojoM)?.effectivePrice).toBe(800)
    expect(prices.get(rojoM)?.eventName).toBe('Rojo 20%')
    expect(prices.get(azulM)?.effectivePrice).toBe(1000)
    expect(prices.get(azulM)?.saleEventIds).toEqual([])
  })

  it('charges the POS sale per variant and records the campaign only on that line', async () => {
    const event = await createSaleEventData(storeId, campaign())

    const result = await createPosOrderService(userId, {
      storeId,
      branchId,
      items: [
        { variantId: rojoM, productId: remeraId, quantity: 1, price: 1000 },
        { variantId: azulM, productId: remeraId, quantity: 1, price: 1000 },
      ],
      payments: [{ method: 'CASH', amount: 1800 }],
    })
    expect(result.total).toBe(1800)

    const items = await prisma.orderItem.findMany({ where: { orderId: result.orderId } })
    const rojoLine = items.find((i) => i.variantId === rojoM)!
    const azulLine = items.find((i) => i.variantId === azulM)!
    expect(rojoLine.price.toNumber()).toBe(800)
    expect(azulLine.price.toNumber()).toBe(1000)

    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    const lineCampaigns = (created.metadata as { lineCampaigns: Record<string, Array<{ saleEventId: string; name: string }>> }).lineCampaigns
    expect(lineCampaigns[rojoLine.id]).toEqual([{ saleEventId: event.id, name: 'Rojo 20%' }])
    expect(lineCampaigns[azulLine.id]).toBeUndefined()
  })

  it('charges the storefront order per variant', async () => {
    await createSaleEventData(storeId, campaign())

    const result = await createStorefrontOrderService(null, {
      storeId,
      branchId,
      items: [
        { variantId: rojoM, productId: remeraId, quantity: 1 },
        { variantId: azulM, productId: remeraId, quantity: 1 },
      ],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: 'comprador@example.com',
    })
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })

    expect(saved.subtotal.toNumber()).toBe(2000)
    expect(saved.discountTotal.toNumber()).toBe(200)
    expect(saved.total.toNumber()).toBe(1800)
  })

  it('keeps whole-product campaigns pricing every variant', async () => {
    await createSaleEventData(storeId, campaign({ name: 'Remera 10%', value: 10, productIds: [remeraId], variantIds: [] }))

    const prices = await resolveEffectivePricesBatch(
      [
        { variantId: rojoM, productId: remeraId },
        { variantId: azulM, productId: remeraId },
        { variantId: tazaVariant, productId: tazaId },
      ],
      storeId,
    )

    expect(prices.get(rojoM)?.effectivePrice).toBe(900)
    expect(prices.get(azulM)?.effectivePrice).toBe(900)
    expect(prices.get(tazaVariant)?.effectivePrice).toBe(1000)
  })
})

describe('expired products flag', () => {
  it('looks only at the picked variants batches', async () => {
    const picked = await createSaleEventData(storeId, campaign())
    const whole = await createSaleEventData(storeId, campaign({ name: 'Remera entera', productIds: [remeraId], variantIds: [] }))

    // Expired batch only on Azul / M
    await prisma.productBatch.create({
      data: {
        storeId,
        productId: remeraId,
        variantId: azulM,
        branchId,
        quantity: 3,
        expiryDate: new Date(Date.now() - 86_400_000),
        receivedAt: new Date(Date.now() - 30 * 86_400_000),
      },
    })

    const { expiredEventIds } = await getSaleEventsData(storeId)
    expect(expiredEventIds.has(picked.id)).toBe(false)
    expect(expiredEventIds.has(whole.id)).toBe(true)
  })

  it('flags a picked-variants campaign when one of its variants has an expired batch', async () => {
    const picked = await createSaleEventData(storeId, campaign())

    await prisma.productBatch.create({
      data: {
        storeId,
        productId: remeraId,
        variantId: rojoM,
        branchId,
        quantity: 2,
        expiryDate: new Date(Date.now() - 86_400_000),
        receivedAt: new Date(Date.now() - 30 * 86_400_000),
      },
    })

    const { expiredEventIds } = await getSaleEventsData(storeId)
    expect(expiredEventIds.has(picked.id)).toBe(true)
  })
})
