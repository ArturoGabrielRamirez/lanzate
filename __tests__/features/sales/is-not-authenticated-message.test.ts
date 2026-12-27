/**
 * isNotAuthenticatedMessage (offline stage 7)
 *
 * The three "not signed in" answers a queued upload can get (sales, cash registers, auth) mean the session is gone:
 * the queue waits for a new sign-in. Nothing else does, and a missing message does not.
 */

import { describe, expect, it } from 'bun:test'

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants'
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { classifyCashShiftSyncError } from '@/features/sales/utils/classify-cash-shift-sync-error'
import { classifySyncError } from '@/features/sales/utils/classify-sync-error'
import { isNotAuthenticatedMessage } from '@/features/sales/utils/is-not-authenticated-message'

describe('isNotAuthenticatedMessage', () => {
  it.each([
    ['sales', ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED],
    ['cash registers', CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED],
    ['auth', AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED],
  ])('%s: the not-authenticated message is recognized', (_name, message) => {
    expect(isNotAuthenticatedMessage(message)).toBe(true)
  })

  it('undefined, empty and unrelated messages are not', () => {
    expect(isNotAuthenticatedMessage(undefined)).toBe(false)
    expect(isNotAuthenticatedMessage('')).toBe(false)
    expect(isNotAuthenticatedMessage('errors.order.itemsMin')).toBe(false)
    expect(isNotAuthenticatedMessage(ORDER_ERROR_MESSAGES.NOT_FOUND)).toBe(false)
  })

  it('an expired session is a retry (the item does not go to "Rechazada"): each upload with the message its action returns', () => {
    // `createPosOrderAction` answers with the order message; `syncOfflineCashShiftOperationAction` with the cash one.
    expect(classifySyncError({ kind: 'response', message: ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED })).toBe('retry')
    expect(classifyCashShiftSyncError({ kind: 'response', message: CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED })).toBe('retry')
  })
})
