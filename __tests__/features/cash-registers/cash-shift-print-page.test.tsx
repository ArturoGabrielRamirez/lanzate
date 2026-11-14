/**
 * Closing ticket page — guard (cash registers stage 12, spec §6.3, §7, §4.18)
 *
 * `app/[locale]/(print)/stores/[subdomain]/cash-shifts/[shiftId]/print/page.tsx`
 * answers `notFound()` (the route looks like it does not exist) when:
 * - the person has no access to the store (neither owner nor active employee);
 * - the store is deleted;
 * - the store is outside the release flag (no data read at all);
 * - the shift is not of this store (the data function finds nothing);
 * - the shift is still open;
 * - the person is an employee who is not the cashier, did not close it and
 *   does not supervise.
 * It renders the ticket for the cashier, whoever closed it, a supervisor and
 * the owner, with the register in the toolbar title.
 *
 * `next-intl/server` cannot run outside a Next request (`getTranslations` throws
 * "not supported in Client Components" in bun): it is replaced by
 * `createTranslator` from next-intl over the real Spanish messages. The client
 * side keeps using the real provider through `render-with-intl`.
 */

import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { createTranslator } from 'next-intl'

import { render } from '@/__tests__/helpers/render-with-intl'
import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants'
import type { CashShiftReceipt } from '@/features/cash-registers/types/cash-registers.types'
import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types'
import messages from '@/messages/es.json'

const PREVIEW_STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0]

mock.module('next-intl/server', () => ({
  getTranslations: async (namespace?: string) =>
    createTranslator({ locale: 'es', messages, namespace: namespace as never }),
}))

let viewerId = 'cashier'
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: viewerId } }),
}))

let access: StoreAccessContext | null = null
const accessCalls: Array<[string, string]> = []
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async (subdomain: string, userId: string) => {
    accessCalls.push([subdomain, userId])
    return access
  },
  getStoreAccessContextByIdData: async () => access,
}))

let shift: CashShiftReceipt | null = null
const receiptCalls: Array<[string, string]> = []
mock.module('@/features/cash-registers/data/get-cash-shift-receipt.data', () => ({
  getCashShiftReceiptData: async (shiftId: string, storeId: string) => {
    receiptCalls.push([shiftId, storeId])
    return shift
  },
}))

const NO_PERMISSIONS = {
  can_create_orders: true,
  can_update_orders: true,
  can_create_products: false,
  can_update_products: false,
  can_manage_stock: false,
  can_approve_batch_adjustments: false,
  can_process_refunds: false,
  can_view_reports: false,
  can_manage_employees: false,
  can_manage_branches: false,
  can_manage_store: false,
  can_manage_promotions: false,
  can_operate_cash_register: true,
  can_record_cash_movements: true,
  can_supervise_cash_registers: false,
} as StoreEmployeePermissions

function storeOf(id: string, deletedAt: Date | null = null) {
  return { id, name: 'Lo de Mauri', subdomain: 'lo-de-mauri', logoUrl: null, deletedAt, ownerId: 'owner' }
}

function employeeAccess(permissions: Partial<StoreEmployeePermissions> = {}, storeId = PREVIEW_STORE_ID): StoreAccessContext {
  return { store: storeOf(storeId), isOwner: false, permissions: { ...NO_PERMISSIONS, ...permissions } } as unknown as StoreAccessContext
}

function ownerAccess(): StoreAccessContext {
  return { store: storeOf(PREVIEW_STORE_ID), isOwner: true, permissions: null } as unknown as StoreAccessContext
}

function closedShift(overrides: Partial<CashShiftReceipt> = {}): CashShiftReceipt {
  return {
    shiftId: 'shift-1',
    openedByUserId: 'cashier',
    closedByUserId: 'closer',
    registerName: 'Caja 2',
    branchName: 'Centro',
    cashierName: 'Ana',
    closedByName: 'Bruno',
    openedAt: new Date('2026-11-13T12:12:00Z'),
    closedAt: new Date('2026-11-13T21:40:00Z'),
    closeKind: 'COUNTED',
    openingCountedCash: 0,
    methods: [],
    cashRefunded: 0,
    movements: [],
    closingExpectedCash: 1000,
    closingCountedCash: 1000,
    closingDifference: 0,
    closingDifferenceReason: null,
    closingWithdrawal: 0,
    leftInRegister: 1000,
    pendingSupplierPayments: [],
    ...overrides,
  }
}

const PARAMS = { subdomain: 'lo-de-mauri', shiftId: 'shift-1', locale: 'es' }

/** Runs the page; returns the element, or the notFound marker. */
async function runPage(): Promise<{ element: React.ReactElement | null; notFound: boolean }> {
  const { default: CashShiftPrintPage } = await import('@/app/[locale]/(print)/stores/[subdomain]/cash-shifts/[shiftId]/print/page')
  try {
    const element = await CashShiftPrintPage({ params: Promise.resolve(PARAMS) })
    return { element, notFound: false }
  } catch (error) {
    const digest = (error as { digest?: string }).digest ?? ''
    if (digest.includes('404')) return { element: null, notFound: true }
    throw error
  }
}

beforeEach(() => {
  viewerId = 'cashier'
  access = employeeAccess()
  shift = closedShift()
  accessCalls.length = 0
  receiptCalls.length = 0
  window.print = () => {}
})

afterEach(cleanup)

describe('CashShiftPrintPage — notFound()', () => {
  it('without access to the store', async () => {
    access = null
    expect((await runPage()).notFound).toBe(true)
    expect(receiptCalls).toHaveLength(0)
  })

  it('with the store deleted', async () => {
    access = { ...ownerAccess(), store: storeOf(PREVIEW_STORE_ID, new Date()) } as unknown as StoreAccessContext
    expect((await runPage()).notFound).toBe(true)
    expect(receiptCalls).toHaveLength(0)
  })

  it('outside the release flag, without reading the shift', async () => {
    access = { ...ownerAccess(), store: storeOf('some-real-store-id') } as unknown as StoreAccessContext
    expect((await runPage()).notFound).toBe(true)
    expect(receiptCalls).toHaveLength(0)
  })

  it('a shift of another store (the data function, scoped by store, finds nothing)', async () => {
    shift = null
    expect((await runPage()).notFound).toBe(true)
    expect(receiptCalls).toEqual([['shift-1', PREVIEW_STORE_ID]])
  })

  it('a shift still open', async () => {
    viewerId = 'owner'
    access = ownerAccess()
    shift = closedShift({ closedAt: null, closedByUserId: null, closeKind: null })
    expect((await runPage()).notFound).toBe(true)
  })

  it('an employee who is not the cashier, did not close it and does not supervise', async () => {
    viewerId = 'someone-else'
    access = employeeAccess({ can_operate_cash_register: true })
    expect((await runPage()).notFound).toBe(true)
  })
})

describe('CashShiftPrintPage — renders the ticket', () => {
  async function expectTicket() {
    const { element, notFound } = await runPage()
    expect(notFound).toBe(false)
    const { container } = render(element as React.ReactElement)
    const text = container.textContent ?? ''
    expect(text).toContain('Cierre de caja · Caja 2')
    expect(text).toContain('Centro · Caja 2')
    expect(text).toContain('Ana')
  }

  it('for the cashier of the shift (also under a blind close: decided by Horacio, 2026-11-14)', async () => {
    viewerId = 'cashier'
    access = employeeAccess()
    await expectTicket()
    expect(accessCalls).toEqual([['lo-de-mauri', 'cashier']])
  })

  it('for whoever closed it, without supervising', async () => {
    viewerId = 'closer'
    access = employeeAccess()
    await expectTicket()
  })

  it('for a supervisor who is neither the cashier nor the closer', async () => {
    viewerId = 'supervisor'
    access = employeeAccess({ can_supervise_cash_registers: true })
    await expectTicket()
  })

  it('for the owner, always', async () => {
    viewerId = 'owner'
    access = ownerAccess()
    await expectTicket()
  })

  it('for the cashier of an automatic close (no closer)', async () => {
    viewerId = 'cashier'
    shift = closedShift({ closedByUserId: null, closedByName: null, closeKind: 'AUTO_EMPLOYEE_DEACTIVATED', closingCountedCash: null })
    await expectTicket()
  })
})
