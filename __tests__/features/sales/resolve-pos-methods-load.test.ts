/**
 * resolvePosMethodsLoad Tests (POS fast load, stage 8b)
 *
 * Turns the Promise.allSettled outcome of the payment-methods request into the
 * checkout state:
 * - fulfilled with the list: ready, with the methods (also `[]`, which is ready, not error).
 * - fulfilled with `hasError`: error, `methods: null`.
 * - fulfilled with no payload and no error flag: error (defensive).
 * - rejected: offline, `methods: null`.
 */

import { describe, expect, it } from 'bun:test'

import type { ServerResponse } from '@/features/global/types'
import { resolvePosMethodsLoad } from '@/features/sales/utils/resolve-pos-methods-load'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

type Response = ServerResponse<BranchPaymentMethodRow[]>

function fulfilled(value: Partial<Response>): PromiseSettledResult<Response> {
  return { status: 'fulfilled', value: { message: '', payload: null, hasError: false, ...value } as Response }
}

describe('resolvePosMethodsLoad', () => {
  it('success with methods: ready, with the same list', () => {
    const methods = [{ id: 'pm-1', method: 'CASH' }] as unknown as BranchPaymentMethodRow[]

    const result = resolvePosMethodsLoad(fulfilled({ payload: methods }))

    expect(result.status).toBe('ready')
    expect(result.methods).toBe(methods)
  })

  it('success with an empty list: ready with [] (not error, not null)', () => {
    const result = resolvePosMethodsLoad(fulfilled({ payload: [] }))

    expect(result.status).toBe('ready')
    expect(result.methods).toEqual([])
  })

  it('a server error (hasError): error, methods null', () => {
    const result = resolvePosMethodsLoad(fulfilled({ hasError: true, message: 'errors.store.noPermission', payload: null }))

    expect(result).toEqual({ status: 'error', methods: null })
  })

  it('hasError wins even if a payload came along', () => {
    const result = resolvePosMethodsLoad(fulfilled({ hasError: true, payload: [] }))

    expect(result).toEqual({ status: 'error', methods: null })
  })

  it('no error flag but no payload: error, methods null', () => {
    const result = resolvePosMethodsLoad(fulfilled({ hasError: false, payload: null }))

    expect(result).toEqual({ status: 'error', methods: null })
  })

  it('a rejection (network): offline, methods null', () => {
    const result = resolvePosMethodsLoad({ status: 'rejected', reason: new Error('Failed to fetch') })

    expect(result).toEqual({ status: 'offline', methods: null })
  })
})
