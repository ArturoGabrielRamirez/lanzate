/**
 * Branch payment methods keep their IDs — Integration Tests
 * (sales-full-audit-2026-10-28.md, M21; plan: sales-m21-payment-methods-save.md)
 *
 * Saving the payment methods used to delete and recreate every row, so:
 * - a storefront checkout open with a method's id failed on confirm;
 * - turning a method off erased its alias/CBU/QR.
 * It also accepted methods nobody could pay to (transfer without alias or
 * CBU, Mercado Pago without the connection nor manual data).
 *
 * These tests cover the in-place save (against the real dev DB), the shared
 * "can it be charged" rule, the duplicate check, and the POS store flag.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { findStorefrontPaymentMethodData } from '@/features/sales/data/find-storefront-payment-method.data'
import { PAYMENT_METHOD_VALIDATION_KEYS } from '@/features/stores/constants/branch-payment-methods.constants'
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data'
import { updateBranchPaymentMethodsSchema } from '@/features/stores/schemas/branch-payment-methods.schema'
import { getUserPosStoresService } from '@/features/stores/services/get-user-pos-stores.service'
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types'
import { getMissingCollectionData, isMissingRequired } from '@/features/stores/utils/branch-payment-methods.utils'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'branch-payment-methods-stable-ids-test@example.com'

let userId: string
let storeId: string
let branchId: string

function config(method: BranchPaymentMethodConfig['method'], patch: Partial<BranchPaymentMethodConfig> = {}): BranchPaymentMethodConfig {
  return {
    method,
    customKey: null,
    isEnabled: true,
    surchargeType: 'PERCENTAGE',
    surchargeValue: 0,
    posShowCollectionCard: true,
    posShowShareButtons: true,
    posShowQr: true,
    posShowBrands: true,
    showInStorefront: true,
    ...patch,
  }
}

function rows() {
  return prisma.branchPaymentMethod.findMany({
    where: { branchId },
    select: { id: true, method: true, customKey: true, isEnabled: true, alias: true, label: true },
    orderBy: { createdAt: 'asc' },
  })
}

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'bpm-stable-ids', supabaseId: 'bpm-stable-ids' } })
  const store = await prisma.store.create({ data: { name: 'IDs Estables', subdomain: 'branch-payment-methods-stable-ids-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  userId = user.id
  storeId = store.id
  branchId = branch.id
})

afterAll(async () => {
  await cleanup()
})

describe('updateBranchPaymentMethodsData — saves in place (M21)', () => {
  beforeEach(async () => {
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId } })
  })

  it('keeps every id across two saves', async () => {
    const methods = [config('CASH'), config('TRANSFER', { alias: 'tienda.banco' })]
    await updateBranchPaymentMethodsData(branchId, storeId, methods)
    const first = await rows()

    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH', { surchargeValue: 5 }), config('TRANSFER', { alias: 'tienda.banco' })])
    const second = await rows()

    expect(second.map((r) => r.id)).toEqual(first.map((r) => r.id))
  })

  it('a storefront checkout opened before the save can still be confirmed', async () => {
    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH')])
    const [cash] = await rows()

    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH', { label: 'Efectivo en caja' })])

    const snapshot = await prisma.$transaction((tx) => findStorefrontPaymentMethodData(tx, cash.id, branchId))
    expect(snapshot?.branchPaymentMethodId).toBe(cash.id)
    expect(snapshot?.label).toBe('Efectivo en caja')
  })

  it('turning a method off keeps it, with its alias, and turning it back on restores it', async () => {
    await updateBranchPaymentMethodsData(branchId, storeId, [config('TRANSFER', { alias: 'tienda.banco' })])
    const [before] = await rows()

    await updateBranchPaymentMethodsData(branchId, storeId, [config('TRANSFER', { alias: 'tienda.banco', isEnabled: false })])
    const [off] = await rows()
    expect(off).toMatchObject({ id: before.id, isEnabled: false, alias: 'tienda.banco' })

    await updateBranchPaymentMethodsData(branchId, storeId, [config('TRANSFER', { alias: 'tienda.banco', isEnabled: true })])
    const [on] = await rows()
    expect(on).toMatchObject({ id: before.id, isEnabled: true, alias: 'tienda.banco' })
  })

  it("doesn't create a fixed method that was never saved, comes off and has no data", async () => {
    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH'), config('CARD', { isEnabled: false })])
    expect((await rows()).map((r) => r.method)).toEqual(['CASH'])
  })

  it('removing a custom method deletes only that row', async () => {
    const vale = config('OTHER', { customKey: 'custom-vale', label: 'Vale' })
    const cheque = config('OTHER', { customKey: 'custom-cheque', label: 'Cheque' })
    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH'), vale, cheque])
    const before = await rows()

    await updateBranchPaymentMethodsData(branchId, storeId, [config('CASH'), cheque])
    const after = await rows()

    expect(after.map((r) => r.label ?? r.method)).toEqual(['CASH', 'Cheque'])
    expect(after.map((r) => r.id)).toEqual(before.filter((r) => r.customKey !== 'custom-vale').map((r) => r.id))
  })

  it('a disabled custom method is kept, not deleted', async () => {
    await updateBranchPaymentMethodsData(branchId, storeId, [config('OTHER', { customKey: 'custom-vale', label: 'Vale', isEnabled: false })])
    expect(await rows()).toEqual([expect.objectContaining({ customKey: 'custom-vale', label: 'Vale', isEnabled: false })])
  })
})

describe('getMissingCollectionData — what an enabled method needs to be charged (M21)', () => {
  it('transfer needs an alias or a CBU', () => {
    expect(getMissingCollectionData(config('TRANSFER'))).toBe(PAYMENT_METHOD_VALIDATION_KEYS.TRANSFER_DATA_REQUIRED)
    expect(getMissingCollectionData(config('TRANSFER', { alias: '  ' }))).toBe(PAYMENT_METHOD_VALIDATION_KEYS.TRANSFER_DATA_REQUIRED)
    expect(getMissingCollectionData(config('TRANSFER', { alias: 'tienda.banco' }))).toBeNull()
    expect(getMissingCollectionData(config('TRANSFER', { cbu: '0000003100010000000001' }))).toBeNull()
  })

  it('Mercado Pago: connected, or an MP alias, link or QR without the connection', () => {
    const missing = PAYMENT_METHOD_VALIDATION_KEYS.MERCADOPAGO_DATA_REQUIRED
    expect(getMissingCollectionData(config('MERCADOPAGO'), { isMpConnected: true })).toBeNull()
    expect(getMissingCollectionData(config('MERCADOPAGO'), { isMpConnected: false })).toBe(missing)
    expect(getMissingCollectionData(config('MERCADOPAGO', { aliasMp: 'tienda.mp' }), { isMpConnected: false })).toBeNull()
    expect(getMissingCollectionData(config('MERCADOPAGO', { paymentLink: 'https://mpago.la/x' }), { isMpConnected: false })).toBeNull()
    expect(getMissingCollectionData(config('MERCADOPAGO', { qrImageUrl: 'https://example.com/qr.png' }), { isMpConnected: false })).toBeNull()
  })

  it("Mercado Pago with the connection unknown isn't blocked (the server decides)", () => {
    expect(getMissingCollectionData(config('MERCADOPAGO'))).toBeNull()
  })

  it('cash, card and custom methods never need collection data', () => {
    expect(getMissingCollectionData(config('CASH'))).toBeNull()
    expect(getMissingCollectionData(config('CARD'))).toBeNull()
    expect(getMissingCollectionData(config('OTHER', { customKey: 'custom-vale', label: 'Vale' }))).toBeNull()
  })

  it('the "falta configurar" badge follows the same rule, and still asks a connected MP for manual data', () => {
    expect(isMissingRequired(config('TRANSFER', { cbu: '0000003100010000000001' }))).toBe(false)
    expect(isMissingRequired(config('MERCADOPAGO'))).toBe(true)
    expect(isMissingRequired(config('MERCADOPAGO', { qrImageUrl: 'https://example.com/qr.png' }))).toBe(false)
  })
})

describe('updateBranchPaymentMethodsSchema — repeated methods (M21)', () => {
  async function validationError(methods: BranchPaymentMethodConfig[]) {
    try {
      await updateBranchPaymentMethodsSchema.validate({ branchId, storeId, methods })
      return null
    } catch (error) {
      return (error as Error).message
    }
  }

  it('rejects the same fixed method twice', async () => {
    expect(await validationError([config('CASH'), config('CASH')])).toBe(PAYMENT_METHOD_VALIDATION_KEYS.DUPLICATE_METHOD)
  })

  it('accepts different custom methods', async () => {
    expect(await validationError([
      config('OTHER', { customKey: 'custom-vale', label: 'Vale' }),
      config('OTHER', { customKey: 'custom-cheque', label: 'Cheque' }),
    ])).toBeNull()
  })
})

describe('getUserPosStoresService — isMpConnected (M21)', () => {
  async function storeFlag() {
    const stores = await getUserPosStoresService(userId)
    return stores.find((s) => s.id === storeId)?.isMpConnected
  }

  it('is false without a connection, and true only when CONNECTED', async () => {
    await prisma.storeMercadoPagoConnection.deleteMany({ where: { storeId } })
    expect(await storeFlag()).toBe(false)

    await prisma.storeMercadoPagoConnection.create({ data: { storeId, status: 'PENDING' } })
    expect(await storeFlag()).toBe(false)

    await prisma.storeMercadoPagoConnection.update({ where: { storeId }, data: { status: 'CONNECTED' } })
    expect(await storeFlag()).toBe(true)
  })
})
