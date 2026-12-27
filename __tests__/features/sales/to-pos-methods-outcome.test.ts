/**
 * toPosMethodsOutcome Tests (POS fast load, stage 9a, spec 4.7)
 *
 * Turns the answer of `getPosStoreDataAction` (asked for `paymentMethods`) into the outcome of
 * `resolvePosMethodsLoad`. Each case also checks the status the checkout would get.
 */

import { describe, expect, it } from 'bun:test'

import type { ServerResponse } from '@/features/global/types'
import type { PosStoreData } from '@/features/sales/types/pos-startup.types'
import { resolvePosMethodsLoad } from '@/features/sales/utils/resolve-pos-methods-load'
import { toPosMethodsOutcome } from '@/features/sales/utils/to-pos-methods-outcome'

const LIST = [{ id: 'm1', method: 'CASH' }] as never

function response(over: Partial<ServerResponse<PosStoreData>>): PromiseFulfilledResult<ServerResponse<PosStoreData>> {
  return {
    status: 'fulfilled',
    value: { hasError: false, message: 'ok', payload: { storeId: 's' }, ...over } as ServerResponse<PosStoreData>,
  }
}

describe('toPosMethodsOutcome', () => {
  it('a rejected promise stays rejected: offline, methods null', () => {
    const rejected: PromiseRejectedResult = { status: 'rejected', reason: new Error('network') }
    const outcome = toPosMethodsOutcome(rejected)

    expect(outcome.status).toBe('rejected')
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'offline', methods: null })
  })

  it('hasError of the whole action: fulfilled with hasError and null payload: error', () => {
    const outcome = toPosMethodsOutcome(
      response({ hasError: true, message: 'errors.store.noPermission', payload: null as never }),
    )

    expect(outcome.status).toBe('fulfilled')
    if (outcome.status === 'fulfilled') {
      expect(outcome.value.hasError).toBe(true)
      expect(outcome.value.payload).toBeNull()
      expect(outcome.value.message).toBe('errors.store.noPermission')
    }
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'error', methods: null })
  })

  it('hasError wins even if a payload with the part came along', () => {
    const outcome = toPosMethodsOutcome(
      response({ hasError: true, payload: { storeId: 's', paymentMethods: { ok: true, value: LIST } } }),
    )
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'error', methods: null })
  })

  it('part ok with a list: fulfilled with the list: ready', () => {
    const outcome = toPosMethodsOutcome(response({ payload: { storeId: 's', paymentMethods: { ok: true, value: LIST } } }))

    expect(outcome.status).toBe('fulfilled')
    if (outcome.status === 'fulfilled') {
      expect(outcome.value.hasError).toBe(false)
      expect(outcome.value.payload).toEqual(LIST)
    }
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'ready', methods: LIST })
  })

  it('part ok with []: fulfilled with []: ready with an empty list (not an error)', () => {
    const outcome = toPosMethodsOutcome(response({ payload: { storeId: 's', paymentMethods: { ok: true, value: [] } } }))

    if (outcome.status === 'fulfilled') expect(outcome.value.payload).toEqual([])
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'ready', methods: [] })
  })

  it('part absent: error', () => {
    const outcome = toPosMethodsOutcome(response({ payload: { storeId: 's' } }))

    if (outcome.status === 'fulfilled') {
      expect(outcome.value.hasError).toBe(true)
      expect(outcome.value.payload).toBeNull()
    }
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'error', methods: null })
  })

  it('part { ok: false }: error', () => {
    const outcome = toPosMethodsOutcome(response({ payload: { storeId: 's', paymentMethods: { ok: false } } }))
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'error', methods: null })
  })

  it('a null payload without hasError: error', () => {
    const outcome = toPosMethodsOutcome(response({ payload: null as never }))
    expect(resolvePosMethodsLoad(outcome)).toEqual({ status: 'error', methods: null })
  })
})
