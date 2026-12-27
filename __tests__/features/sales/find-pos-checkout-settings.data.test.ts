/**
 * findPosCheckoutSettingsData Tests (POS fast load, stage 8)
 *
 * A read that never writes:
 * - With a stored row: Decimal columns come back as numbers and the row's id is kept.
 * - Without a row: the defaults (same values as the `create` of
 *   getCheckoutSettingsData and the schema `@default`s), `id: ''` and the
 *   received `storeId`.
 * - Never calls `upsert`, `create` or `update`.
 * Prisma is mocked.
 */

import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

const { Decimal } = Prisma

let storedRow: Record<string, unknown> | null = null
const findUniqueCalls: unknown[] = []
const writeCalls: string[] = []

mock.module('@/lib/prisma', () => ({
  prisma: {
    storeCheckoutSettings: {
      findUnique: async (args: unknown) => {
        findUniqueCalls.push(args)
        return storedRow
      },
      upsert: async () => {
        writeCalls.push('upsert')
        return null
      },
      create: async () => {
        writeCalls.push('create')
        return null
      },
      update: async () => {
        writeCalls.push('update')
        return null
      },
    },
  },
}))

// Loaded after the mocks above
const { findPosCheckoutSettingsData } = await import('@/features/sales/data/find-pos-checkout-settings.data')

beforeEach(() => {
  storedRow = null
  findUniqueCalls.length = 0
  writeCalls.length = 0
})

describe('findPosCheckoutSettingsData', () => {
  it('with a stored row: returns it with Decimal columns as numbers', async () => {
    const stored = {
      id: 'settings-1',
      storeId: 'store-1',
      multiplePaymentsEnabled: true,
      perBranchPaymentMethods: false,
      payLaterEnabled: false,
      reservationsEnabled: true,
      fiadoEnabled: true,
      allowGuestCheckout: false,
      minimumOrderAmount: new Decimal('5000.50'),
      maximumOrderAmount: null,
      shippingFlatRate: new Decimal('800'),
      shippingFreeAbove: null,
      reservationMinutesMercadoPago: 15,
      reservationHoursOther: 24,
    }
    storedRow = stored

    const row = await findPosCheckoutSettingsData('store-1')

    expect(row).toEqual({
      ...stored,
      minimumOrderAmount: 5000.5,
      shippingFlatRate: 800,
    })
    expect(typeof row.minimumOrderAmount).toBe('number')
    expect(findUniqueCalls).toHaveLength(1)
    expect((findUniqueCalls[0] as { where: unknown }).where).toEqual({ storeId: 'store-1' })
  })

  it('without a row: returns the defaults for the received store, with an empty id', async () => {
    const row = await findPosCheckoutSettingsData('store-9')

    expect(row).toEqual({
      id: '',
      storeId: 'store-9',
      multiplePaymentsEnabled: false,
      perBranchPaymentMethods: true,
      payLaterEnabled: true,
      reservationsEnabled: true,
      fiadoEnabled: false,
      allowGuestCheckout: true,
      minimumOrderAmount: null,
      maximumOrderAmount: null,
      shippingFlatRate: null,
      shippingFreeAbove: null,
      reservationMinutesMercadoPago: 30,
      reservationHoursOther: 48,
    })
  })

  it('never writes, with or without a row', async () => {
    await findPosCheckoutSettingsData('store-1')
    storedRow = {
      id: 's',
      storeId: 'store-1',
      multiplePaymentsEnabled: false,
      perBranchPaymentMethods: true,
      payLaterEnabled: true,
      reservationsEnabled: true,
      fiadoEnabled: false,
      allowGuestCheckout: true,
      minimumOrderAmount: null,
      maximumOrderAmount: null,
      shippingFlatRate: null,
      shippingFreeAbove: null,
      reservationMinutesMercadoPago: 30,
      reservationHoursOther: 48,
    }
    await findPosCheckoutSettingsData('store-1')

    expect(writeCalls).toEqual([])
  })
})
