/**
 * Pure builders for the POS startup tests (fast-load stage 2): stores, branches, the shift
 * answer, the startup's parts and the `ServerResponse` envelope. No mocks in here: every test
 * file does its own `mock.module` (one process per file).
 */

import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import type { PosStartup, PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosBranch, PosStore } from '@/features/sales/types/pos.types'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

export function okResponse<T>(payload: T): ServerResponse<T> {
  return { hasError: false, message: 'success', payload }
}

export function errorResponse<T>(): ServerResponse<T> {
  return { hasError: true, message: 'global.errors.unexpected', payload: null }
}

export function makeStore(id: string, name = `Tienda ${id}`): PosStore {
  return {
    id,
    name,
    subdomain: id,
    logoUrl: null,
    taxRate: 0,
    defaultFulfillmentType: 'PICKUP',
    defaultCheckoutMode: 'PAID',
    depositDefaultPercent: 0,
    showProductCost: false,
    notesRequirement: 'OPTIONAL',
    customerRequirement: 'OPTIONAL',
    mpFeeRate: 0,
    isMpConnected: false,
  } as unknown as PosStore
}

export function makeBranch(id: string, name: string, isMain = false): PosBranch {
  return { id, name, isMain, supportsDelivery: false, supportsPickup: true }
}

export function makeCheckoutSettings(storeId: string, overrides: Partial<CheckoutSettingsRow> = {}): CheckoutSettingsRow {
  return {
    id: '',
    storeId,
    multiplePaymentsEnabled: false,
    perBranchPaymentMethods: false,
    payLaterEnabled: false,
    reservationsEnabled: false,
    fiadoEnabled: false,
    allowGuestCheckout: true,
    minimumOrderAmount: null,
    maximumOrderAmount: null,
    shippingFlatRate: null,
    shippingFreeAbove: null,
    reservationMinutesMercadoPago: 30,
    reservationHoursOther: 24,
    ...overrides,
  }
}

export function makeShiftResult(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose: false },
    shift: null,
    canOperate: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  }
}

export const OPEN_SHIFT: NonNullable<GetMyCashShiftResult['shift']> = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja 2' },
  branch: { id: 'north', name: 'Norte' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 0,
  movements: [],
  pendingSupplierPayments: [],
}

export const DEFAULT_BRANCHES: PosBranch[] = [makeBranch('main', 'Centro', true), makeBranch('north', 'Norte')]

interface StoreDataOptions {
  branches?: PosBranch[] | null
  shift?: GetMyCashShiftResult | null
  askedReference?: string | null
  /** `undefined`: the part is absent (cash registers not available for the store). */
  withShift?: boolean
  checkoutSettings?: Partial<CheckoutSettingsRow> | null
  nextSaleNumber?: number | null
}

/** The parts the server answers for one store; `null` for a part means "that part failed". */
export function makeStoreData(storeId: string, options: StoreDataOptions = {}): PosStoreData {
  const { branches = DEFAULT_BRANCHES, shift = makeShiftResult(), askedReference = null, withShift = true } = options
  const { checkoutSettings = {}, nextSaleNumber = 7 } = options
  const data: PosStoreData = {
    storeId,
    branches: branches ? { ok: true, value: branches } : { ok: false },
    checkoutSettings: checkoutSettings ? { ok: true, value: makeCheckoutSettings(storeId, checkoutSettings) } : { ok: false },
    nextSaleNumber: nextSaleNumber === null ? { ok: false } : { ok: true, value: nextSaleNumber },
  }
  if (withShift) {
    data.cashShift = shift ? { ok: true, value: shift, askedReference } : { ok: false, askedReference }
  }
  return data
}

export function makeStartup(
  stores: PosStore[],
  storeId: string | null,
  options: StoreDataOptions & { dataError?: boolean } = {},
): PosStartup {
  if (options.dataError) return { stores, storeId, data: null, dataError: true }
  return { stores, storeId, data: storeId ? makeStoreData(storeId, options) : null }
}

/** A promise whose resolution the test decides (to order the answers of two requests). */
export function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
