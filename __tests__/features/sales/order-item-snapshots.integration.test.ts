/**
 * OrderItem snapshots — cost, variant name, promo ids, tax rate
 * (bajo "la línea no guarda costo/variante/promo/impuesto", sales-bajo-order-item-snapshots.md)
 *
 * Against the real dev DB, with real POS sales (createPosOrderService).
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'order-item-snapshots-test@example.com'

let userId: string
let storeId: string
let branchId: string
let costReal: { productId: string; variantId: string } // cost 40, price 100, no attributes
let noCost: { productId: string; variantId: string } // cost null, price 100, "Talla M / Color Rojo"
let zeroCost: { productId: string; variantId: string } // cost 0, price 50, no attributes
let promoProduct: { productId: string; variantId: string } // cost null, price 100, no attributes

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: owner } })
  await prisma.saleEvent.deleteMany({ where: { store: owner } })
  await prisma.variantAttributeValue.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.productAttribute.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: owner } } })
  await prisma.branch.deleteMany({ where: { store: owner } })
  await prisma.store.deleteMany({ where: owner })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId: costReal.variantId, productId: costReal.productId, quantity: 1, price: 100 }],
    payments: [{ method: 'CASH', amount: 100 }],
    ...overrides,
  }
}

beforeAll(async () => {
  await cleanup()

  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'order-item-snap', supabaseId: 'order-item-snap' } })
  const store = await prisma.store.create({ data: { name: 'Snapshots', subdomain: 'order-item-snapshots-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })

  userId = user.id
  storeId = store.id
  branchId = branch.id

  const costRealProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Con costo', slug: 'snap-costo', storeId: store.id, trackInventory: false },
  })
  const costRealVariant = await prisma.productVariant.create({
    data: { sku: 'SNAP-COSTO', price: 100, cost: 40, productId: costRealProduct.id, storeId: costRealProduct.storeId },
  })
  costReal = { productId: costRealProduct.id, variantId: costRealVariant.id }

  const noCostProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Sin costo', slug: 'snap-sin-costo', storeId: store.id, trackInventory: false },
  })
  const noCostVariant = await prisma.productVariant.create({
    data: { sku: 'SNAP-SINCOSTO', price: 100, cost: null, productId: noCostProduct.id, storeId: noCostProduct.storeId },
  })
  const tallaDefinition = await prisma.storeAttributeDefinition.create({
    data: { storeId: store.id, name: 'Talla', normalizedName: 'talla', type: 'TEXT' },
  })
  const colorDefinition = await prisma.storeAttributeDefinition.create({
    data: { storeId: store.id, name: 'Color', normalizedName: 'color', type: 'TEXT' },
  })
  const talla = await prisma.productAttribute.create({
    data: { name: 'Talla', type: 'TEXT', productId: noCostProduct.id, definitionId: tallaDefinition.id, values: { create: [{ value: 'M' }] } },
    include: { values: true },
  })
  const color = await prisma.productAttribute.create({
    data: { name: 'Color', type: 'TEXT', productId: noCostProduct.id, definitionId: colorDefinition.id, values: { create: [{ value: 'Rojo' }] } },
    include: { values: true },
  })
  await prisma.variantAttributeValue.createMany({
    data: [
      { variantId: noCostVariant.id, attributeValueId: talla.values[0].id },
      { variantId: noCostVariant.id, attributeValueId: color.values[0].id },
    ],
  })
  noCost = { productId: noCostProduct.id, variantId: noCostVariant.id }

  const zeroCostProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Costo cero', slug: 'snap-costo-cero', storeId: store.id, trackInventory: false },
  })
  const zeroCostVariant = await prisma.productVariant.create({
    data: { sku: 'SNAP-CEROCOSTO', price: 50, cost: 0, productId: zeroCostProduct.id, storeId: zeroCostProduct.storeId },
  })
  zeroCost = { productId: zeroCostProduct.id, variantId: zeroCostVariant.id }

  const promoProductEntity = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Con promo', slug: 'snap-promo', storeId: store.id, trackInventory: false },
  })
  const promoVariant = await prisma.productVariant.create({
    data: { sku: 'SNAP-PROMO', price: 100, cost: null, productId: promoProductEntity.id, storeId: promoProductEntity.storeId },
  })
  promoProduct = { productId: promoProductEntity.id, variantId: promoVariant.id }
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.store.update({ where: { id: storeId }, data: { taxRate: 0 } })
})

describe('OrderItem snapshots (cost, variant name, promo ids, tax rate)', () => {
  it('real cost loaded on the variant: costSnapshot is the real cost, not an estimate', async () => {
    const result = await createPosOrderService(userId, sale({
      items: [{ variantId: costReal.variantId, productId: costReal.productId, quantity: 2, price: 100 }],
      payments: [{ method: 'CASH', amount: 200 }],
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.costSnapshot?.toNumber()).toBe(40)
    expect(item.costSnapshotIsEstimate).toBe(false)
    // No promo touched this line and the store tax was reset to 0 in beforeEach.
    expect(item.saleEventIdsSnapshot).toEqual([])
    expect(item.taxRateSnapshot?.toNumber()).toBe(0)
  })

  it('no cost on the variant: costSnapshot falls back to the list price, flagged as an estimate; variantNameSnapshot has the attribute combination', async () => {
    const result = await createPosOrderService(userId, sale({
      items: [{ variantId: noCost.variantId, productId: noCost.productId, quantity: 1, price: 100 }],
      payments: [{ method: 'CASH', amount: 100 }],
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.costSnapshot?.toNumber()).toBe(100)
    expect(item.costSnapshotIsEstimate).toBe(true)
    expect(item.variantNameSnapshot).toBe('M / Rojo')
  })

  it('cost at 0 on the variant is treated the same as no cost', async () => {
    const result = await createPosOrderService(userId, sale({
      items: [{ variantId: zeroCost.variantId, productId: zeroCost.productId, quantity: 1, price: 50 }],
      payments: [{ method: 'CASH', amount: 50 }],
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.costSnapshot?.toNumber()).toBe(50)
    expect(item.costSnapshotIsEstimate).toBe(true)
  })

  it('a simple variant with no attributes gets a null variantNameSnapshot', async () => {
    const result = await createPosOrderService(userId, sale({
      items: [{ variantId: costReal.variantId, productId: costReal.productId, quantity: 1, price: 100 }],
      payments: [{ method: 'CASH', amount: 100 }],
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.variantNameSnapshot).toBeNull()
  })

  it('with a running promo, costSnapshot falls back to the list price (unitPrice), never the discounted price; saleEventIdsSnapshot carries the applied promo', async () => {
    const campaign = await prisma.saleEvent.create({
      data: {
        storeId,
        name: 'Finde 20%',
        discountType: 'PERCENTAGE',
        value: new Prisma.Decimal(20),
        scope: 'ALL_STORE',
        startAt: new Date(Date.now() - 3600_000),
      },
    })

    const result = await createPosOrderService(userId, sale({
      items: [{ variantId: promoProduct.variantId, productId: promoProduct.productId, quantity: 1, price: 100 }],
      payments: [{ method: 'CASH', amount: 80 }],
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.unitPrice.toNumber()).toBe(100)
    expect(item.price.toNumber()).toBe(80)
    expect(item.costSnapshot?.toNumber()).toBe(100)
    expect(item.costSnapshotIsEstimate).toBe(true)
    expect(item.saleEventIdsSnapshot).toEqual([campaign.id])
  })

  it('chains two combinable promos on the same line (D1): saleEventIdsSnapshot has both ids', async () => {
    const startAt = new Date(Date.now() - 3600_000)
    const store10 = await prisma.saleEvent.create({
      data: { storeId, name: 'Tienda 10%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(10), scope: 'ALL_STORE', combinable: true, startAt, createdAt: new Date(Date.now() - 7200_000) },
    })
    const product20 = await prisma.saleEvent.create({
      data: {
        storeId,
        name: 'Promo 20%',
        discountType: 'PERCENTAGE',
        value: new Prisma.Decimal(20),
        scope: 'SPECIFIC_PRODUCTS',
        combinable: true,
        startAt,
        saleEventProducts: { create: { productId: promoProduct.productId } },
      },
    })

    const result = await createPosOrderService(userId, sale({
      items: [{
        variantId: promoProduct.variantId,
        productId: promoProduct.productId,
        quantity: 1,
        price: 100,
        expectedUnitPrice: 72,
        expectedSaleEventIds: [store10.id, product20.id],
      }],
      payments: [{ method: 'CASH', amount: 72 }],
      expectedTotal: 72,
    }))
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })

    expect(item.saleEventIdsSnapshot).toEqual([store10.id, product20.id])
    expect(item.costSnapshot?.toNumber()).toBe(100) // list price, not the 72 charged
    expect(item.costSnapshotIsEstimate).toBe(true)
  })

  it('records the store tax rate at the moment of the sale; a later rate change does not touch the old row', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 21 } })
    const first = await createPosOrderService(userId, sale({ payments: [{ method: 'CASH', amount: 121 }] }))
    const firstItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: first.orderId } })
    expect(firstItem.taxRateSnapshot?.toNumber()).toBe(21)

    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 10.5 } })
    const second = await createPosOrderService(userId, sale({ payments: [{ method: 'CASH', amount: 110.5 }] }))
    const secondItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: second.orderId } })
    expect(secondItem.taxRateSnapshot?.toNumber()).toBe(10.5)

    // Re-reading the first order's item: still 21, the rate change did not touch it.
    const firstItemAgain = await prisma.orderItem.findUniqueOrThrow({ where: { id: firstItem.id } })
    expect(firstItemAgain.taxRateSnapshot?.toNumber()).toBe(21)
  })

  it('two lines in the same sale keep their own snapshots, without mixing up', async () => {
    const result = await createPosOrderService(userId, sale({
      items: [
        { variantId: costReal.variantId, productId: costReal.productId, quantity: 1, price: 100 },
        { variantId: noCost.variantId, productId: noCost.productId, quantity: 1, price: 100 },
      ],
      payments: [{ method: 'CASH', amount: 200 }],
    }))
    const items = await prisma.orderItem.findMany({ where: { orderId: result.orderId }, orderBy: { createdAt: 'asc' } })
    const costRealItem = items.find((i) => i.variantId === costReal.variantId)
    const noCostItem = items.find((i) => i.variantId === noCost.variantId)

    expect(costRealItem?.costSnapshot?.toNumber()).toBe(40)
    expect(costRealItem?.costSnapshotIsEstimate).toBe(false)
    expect(noCostItem?.costSnapshot?.toNumber()).toBe(100)
    expect(noCostItem?.costSnapshotIsEstimate).toBe(true)
    expect(noCostItem?.variantNameSnapshot).toBe('M / Rojo')
    expect(costRealItem?.variantNameSnapshot).toBeNull()
  })
})
