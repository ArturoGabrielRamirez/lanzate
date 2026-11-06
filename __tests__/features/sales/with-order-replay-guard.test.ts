/**
 * With Order Replay Guard (M31)
 *
 * The sale number is taken inside the transaction, so the guard never re-runs
 * a sale for it. It tells the duplicates that can still happen apart by their
 * columns (built as Prisma 7's adapter reports them, without meta.target):
 * - clientReferenceId → the order that won, no re-run;
 * - mpPaymentId → one more run (verification then rejects the payment), and
 *   a second collision becomes "this payment was already used";
 * - anything else → rethrown, no re-run.
 */

import { Prisma } from '@prisma/client'
import { describe, expect, it } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { withOrderReplayGuard } from '@/features/sales/utils/with-order-replay-guard'

function p2002(fields: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.2.0',
    meta: { driverAdapterError: { cause: { kind: 'UniqueConstraintViolation', constraint: { fields } } } },
  })
}

/** A run() that fails with each error in turn, then resolves with 'created'. */
function runFailing(...errors: Error[]) {
  let calls = 0
  const run = async () => {
    const error = errors[calls++]
    if (error) throw error
    return 'created'
  }
  return { run, calls: () => calls }
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise
    return null
  } catch (error) {
    return error
  }
}

describe('withOrderReplayGuard', () => {
  it('returns the result of a sale without conflicts, run once', async () => {
    const { run, calls } = runFailing()
    expect(await withOrderReplayGuard({ run, findExisting: null })).toBe('created')
    expect(calls()).toBe(1)
  })

  it('a clientReferenceId race returns the order that won without re-running', async () => {
    const { run, calls } = runFailing(p2002(['store_id', 'channel', 'client_reference_id']))
    expect(await withOrderReplayGuard({ run, findExisting: async () => 'existing' })).toBe('existing')
    expect(calls()).toBe(1)
  })

  it('a clientReferenceId conflict without an order to return is rethrown', async () => {
    const conflict = p2002(['store_id', 'channel', 'client_reference_id'])
    const { run } = runFailing(conflict)
    expect(await errorOf(withOrderReplayGuard({ run, findExisting: async () => null }))).toBe(conflict)
  })

  it('an mpPaymentId race runs the sale once more', async () => {
    const { run, calls } = runFailing(p2002(['mp_payment_id']))
    expect(await withOrderReplayGuard({ run, findExisting: null })).toBe('created')
    expect(calls()).toBe(2)
  })

  it('a second mpPaymentId collision is reported as an already-used payment', async () => {
    const { run, calls } = runFailing(p2002(['mp_payment_id']), p2002(['mp_payment_id']))
    const error = await errorOf(withOrderReplayGuard({ run, findExisting: null }))
    expect(error).toBeInstanceOf(PosOrderError)
    expect((error as Error).message).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_ALREADY_USED)
    expect(calls()).toBe(2)
  })

  it('the re-run surfaces its own error (verification rejecting the payment)', async () => {
    const rejected = new PosOrderError(ORDER_ERROR_MESSAGES.MP_PAYMENT_ALREADY_USED)
    const { run } = runFailing(p2002(['mp_payment_id']), rejected)
    expect(await errorOf(withOrderReplayGuard({ run, findExisting: null }))).toBe(rejected)
  })

  it('any other duplicate (a sale number included) is rethrown without re-running', async () => {
    const conflict = p2002(['store_id', 'sale_number'])
    const { run, calls } = runFailing(conflict)
    expect(await errorOf(withOrderReplayGuard({ run, findExisting: async () => 'existing' }))).toBe(conflict)
    expect(calls()).toBe(1)
  })

  it('a non-duplicate error is rethrown untouched', async () => {
    const boom = new Error('boom')
    const { run, calls } = runFailing(boom)
    expect(await errorOf(withOrderReplayGuard({ run, findExisting: null }))).toBe(boom)
    expect(calls()).toBe(1)
  })
})
