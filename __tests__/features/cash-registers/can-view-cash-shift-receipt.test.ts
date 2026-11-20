/**
 * canViewCashShiftReceipt + formatReceiptDateTime (cash registers stage 12,
 * spec §7 "Ticket de cierre", S12)
 *
 * - Who may see a closing ticket: the shift's cashier, whoever closed it, and
 *   a supervisor (the owner is a supervisor through getCashActorContext, R5).
 *   Anyone else: false.
 * - The ticket's date and time are pinned to Argentina (it renders on the
 *   server, in UTC), with the year.
 */

import { describe, expect, it } from 'bun:test'

import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service'
import { canViewCashShiftReceipt } from '@/features/cash-registers/utils/can-view-cash-shift-receipt'
import { formatReceiptDateTime } from '@/features/cash-registers/utils/format-receipt-date-time'
import type { StoreAccessContext } from '@/features/employees/types/employee.types'

const SHIFT = { openedByUserId: 'cashier', closedByUserId: 'closer' }

describe('canViewCashShiftReceipt', () => {
  it('the cashier of the shift may see it', () => {
    expect(canViewCashShiftReceipt({ viewerUserId: 'cashier', isSupervisor: false, ...SHIFT })).toBe(true)
  })

  it('whoever closed it may see it, without supervising', () => {
    expect(canViewCashShiftReceipt({ viewerUserId: 'closer', isSupervisor: false, ...SHIFT })).toBe(true)
  })

  it('a supervisor may see any shift of the store', () => {
    expect(canViewCashShiftReceipt({ viewerUserId: 'someone', isSupervisor: true, ...SHIFT })).toBe(true)
  })

  it('a third employee without "Supervisar cajas" may not', () => {
    expect(canViewCashShiftReceipt({ viewerUserId: 'someone', isSupervisor: false, ...SHIFT })).toBe(false)
  })

  it('an automatic close without a closer (closedByUserId null) does not let anyone else in', () => {
    expect(
      canViewCashShiftReceipt({ viewerUserId: 'someone', isSupervisor: false, openedByUserId: 'cashier', closedByUserId: null }),
    ).toBe(false)
    expect(
      canViewCashShiftReceipt({ viewerUserId: 'cashier', isSupervisor: false, openedByUserId: 'cashier', closedByUserId: null }),
    ).toBe(true)
  })

  it('the owner always may: getCashActorContext makes the owner a supervisor', () => {
    const ownerAccess = { store: {}, isOwner: true, permissions: null } as unknown as StoreAccessContext
    const actor = getCashActorContext(ownerAccess)

    expect(canViewCashShiftReceipt({ viewerUserId: 'owner', isSupervisor: actor.isSupervisor, ...SHIFT })).toBe(true)
  })
})

describe('formatReceiptDateTime', () => {
  it('prints Argentine time with the year, whatever the process time zone', () => {
    // 2026-11-14 01:30 UTC = 2026-11-13 22:30 ART
    expect(formatReceiptDateTime(new Date('2026-11-14T01:30:00Z'))).toBe('13/11/2026, 22:30')
  })

  it('accepts an ISO string', () => {
    expect(formatReceiptDateTime('2026-11-13T12:12:00Z')).toBe('13/11/2026, 09:12')
  })
})
