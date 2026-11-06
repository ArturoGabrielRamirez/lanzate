/**
 * Regression tests for docs/inventory-cancel-refund.md, hallazgo 5:
 * two concurrent cancellations of the same order don't duplicate the restock
 * (Postgres serializes them and the loser's transaction rolls back entirely),
 * but before this fix the loser's request surfaced a raw/confusing unique-
 * constraint error instead of being treated as "already cancelled" — same
 * outcome the early-return path already gives for a plain repeat cancel.
 *
 * Mocks `@/lib/prisma` directly (cancelOrderService opens its own
 * `prisma.$transaction`, unlike the data-layer functions that receive `tx`
 * as a parameter) — same convention as get-store-orders-paginated.test.ts.
 */
import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockTransaction = vi.fn()
const mockFindUniqueOrThrow = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: (...args: unknown[]) => mockTransaction(...args),
    order: {
      findUniqueOrThrow: (...args: unknown[]) => mockFindUniqueOrThrow(...args),
    },
  },
}))

// Fire-and-forget activity log is only called on the non-conflict success
// path — stub it so an unrelated failure there can't make these tests flaky.
vi.mock('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: vi.fn().mockResolvedValue(undefined),
}))

import { cancelOrderService } from '@/features/sales/services/cancel-order.service'

const ORDER_ID = 'order-001'

/** Shaped like Prisma 7's adapter reports it: database column names, no meta.target (M31). */
function p2002(fields: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.2.0',
    meta: { driverAdapterError: { cause: { kind: 'UniqueConstraintViolation', constraint: { fields } } } },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('cancelOrderService — concurrent cancellation race (hallazgo 5)', () => {
  it('treats a lost race (OrderCancellation.orderId unique conflict) as already-cancelled instead of throwing', async () => {
    mockTransaction.mockRejectedValue(p2002(['order_id']))
    const cancelledOrder = { id: ORDER_ID, lifecycleStatus: 'CANCELLED' }
    mockFindUniqueOrThrow.mockResolvedValue(cancelledOrder)

    const result = await cancelOrderService({
      orderId: ORDER_ID,
      cancelledByUserId: 'user-001',
      stockReturnMode: 'NONE',
    })

    expect(result).toBe(cancelledOrder)
    expect(mockFindUniqueOrThrow).toHaveBeenCalledWith({ where: { id: ORDER_ID } })
  })

  it('does not swallow a P2002 on an unrelated constraint', async () => {
    const unrelatedError = p2002(['order_id', 'branch_id', 'variant_id'])
    mockTransaction.mockRejectedValue(unrelatedError)

    await expect(
      cancelOrderService({
        orderId: ORDER_ID,
        cancelledByUserId: 'user-001',
        stockReturnMode: 'NONE',
      })
    ).rejects.toBe(unrelatedError)

    expect(mockFindUniqueOrThrow).not.toHaveBeenCalled()
  })

  it('does not swallow a non-Prisma error', async () => {
    const genericError = new Error('CANNOT_CANCEL_COMPLETED_ORDER')
    mockTransaction.mockRejectedValue(genericError)

    await expect(
      cancelOrderService({
        orderId: ORDER_ID,
        cancelledByUserId: 'user-001',
        stockReturnMode: 'NONE',
      })
    ).rejects.toBe(genericError)

    expect(mockFindUniqueOrThrow).not.toHaveBeenCalled()
  })
})
