import { isUniqueViolationOn } from '@/features/global/utils/unique-violation'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { OrderReplayGuardOptions } from '@/features/sales/types/order-creation.types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

/**
 * With Order Replay Guard
 *
 * Shared by both channels' order services (point 12). The sale number is
 * taken inside the transaction (M31), so a sale never collides on it and is
 * never re-run for it. The duplicates that can still happen are told apart by
 * their columns, never treated as one:
 *
 * - clientReferenceId — the client submitted the same sale twice at once
 *   (double click, offline replay racing a manual retry): the order that won
 *   is returned, marked `replayed` by findExisting (M30).
 * - mpPaymentId — another till captured the same MercadoPago payment in the
 *   instant between this sale's verification and its insert. The sale runs
 *   once more: verification now sees the payment taken and rejects it ("ya se
 *   usó") or, offline, keeps the sale with a warning and drops the id. A
 *   second collision is reported as the same "already used".
 *
 * Anything else is rethrown untouched.
 */
export async function withOrderReplayGuard<T>({ run, findExisting }: OrderReplayGuardOptions<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    if (isUniqueViolationOn(error, ['storeId', 'channel', 'clientReferenceId'])) {
      const existing = findExisting ? await findExisting() : null
      if (existing) return existing
      throw error
    }

    if (!isUniqueViolationOn(error, ['mpPaymentId'])) throw error
  }

  try {
    return await run()
  } catch (error) {
    if (isUniqueViolationOn(error, ['mpPaymentId'])) throw new PosOrderError(ORDER_ERROR_MESSAGES.MP_PAYMENT_ALREADY_USED)
    throw error
  }
}
