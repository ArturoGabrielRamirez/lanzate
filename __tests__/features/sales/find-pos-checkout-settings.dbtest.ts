/**
 * findPosCheckoutSettingsData - DB Tests (POS fast load, stage 8)
 *
 * Against a throwaway database (bun run test:db find-pos-checkout):
 * - A store that never saved its settings: the defaults returned equal the ones
 *   getCheckoutSettingsData creates, and reading leaves no row behind.
 * - A store with a row: its values come back, as numbers.
 * - Two stores do not mix their settings.
 * Rows are created under their own owner and store, and cleaned by store id.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { findPosCheckoutSettingsData } from '@/features/sales/data/find-pos-checkout-settings.data'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'find-pos-checkout-owner@example.com'

let storeAId: string
let storeBId: string
let storeCId: string

async function cleanup() {
  const owners = await prisma.user.findMany({ where: { email: OWNER_EMAIL }, select: { id: true } })
  const ownerIds = owners.map((owner) => owner.id)
  if (ownerIds.length === 0) return
  const stores = await prisma.store.findMany({ where: { ownerId: { in: ownerIds } }, select: { id: true } })
  const storeIds = stores.map((store) => store.id)
  if (storeIds.length > 0) {
    await prisma.storeCheckoutSettings.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.store.deleteMany({ where: { id: { in: storeIds } } })
  }
  await prisma.user.deleteMany({ where: { id: { in: ownerIds } } })
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'find-pos-checkout-owner', supabaseId: 'find-pos-checkout-owner' },
  })
  const storeA = await prisma.store.create({ data: { name: 'Ajustes A', subdomain: 'find-pos-checkout-a', ownerId: owner.id } })
  const storeB = await prisma.store.create({ data: { name: 'Ajustes B', subdomain: 'find-pos-checkout-b', ownerId: owner.id } })
  const storeC = await prisma.store.create({ data: { name: 'Ajustes C', subdomain: 'find-pos-checkout-c', ownerId: owner.id } })
  storeAId = storeA.id
  storeBId = storeB.id
  storeCId = storeC.id
})

afterAll(async () => {
  await cleanup()
})

describe('findPosCheckoutSettingsData (database)', () => {
  it('a store without settings gets the same defaults getCheckoutSettingsData creates, and no row is left', async () => {
    const read = await findPosCheckoutSettingsData(storeAId)
    expect(await prisma.storeCheckoutSettings.count({ where: { storeId: storeAId } })).toBe(0)

    // getCheckoutSettingsData is the writing reference: it upserts the row with the defaults.
    const created = await getCheckoutSettingsData(storeAId)

    expect(read).toEqual({ ...created, id: '' })
    expect(await prisma.storeCheckoutSettings.count({ where: { storeId: storeAId } })).toBe(1)
  })

  it('a store with a saved row gets its values, as numbers', async () => {
    await prisma.storeCheckoutSettings.create({
      data: {
        storeId: storeBId,
        fiadoEnabled: true,
        multiplePaymentsEnabled: true,
        minimumOrderAmount: 5000,
        perBranchPaymentMethods: false,
      },
    })

    const read = await findPosCheckoutSettingsData(storeBId)

    expect(read.storeId).toBe(storeBId)
    expect(read.id).not.toBe('')
    expect(read.fiadoEnabled).toBe(true)
    expect(read.multiplePaymentsEnabled).toBe(true)
    expect(read.perBranchPaymentMethods).toBe(false)
    expect(read.minimumOrderAmount).toBe(5000)
  })

  it('two stores do not mix their settings, and reading twice still leaves no row for a store without one', async () => {
    const withoutRow = await findPosCheckoutSettingsData(storeCId)
    await findPosCheckoutSettingsData(storeCId)
    const withRow = await findPosCheckoutSettingsData(storeBId)

    expect(withoutRow.storeId).toBe(storeCId)
    expect(withoutRow.fiadoEnabled).toBe(false)
    expect(withoutRow.minimumOrderAmount).toBeNull()
    expect(withRow.fiadoEnabled).toBe(true)
    expect(await prisma.storeCheckoutSettings.count({ where: { storeId: storeCId } })).toBe(0)
  })
})
