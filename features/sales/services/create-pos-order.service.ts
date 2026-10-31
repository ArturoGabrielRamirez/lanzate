'use server'

import { MAX_POS_ORDER_CREATE_RETRIES } from '@/features/sales/constants/pos-order'
import { getPosOrderResultData } from '@/features/sales/data/get-pos-order-result.data'
import { createOrderTransaction } from '@/features/sales/services/create-order-transaction.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'
import { withSaleNumberRetry } from '@/features/sales/utils/with-sale-number-retry'

/**
 * Create POS Order Service
 *
 * Thin POS entry point to the single sale transaction (createOrderTransaction,
 * point 12 — shared with the storefront). Handles two concerns around it:
 *
 * 1. Idempotency — if `clientReferenceId` is provided and an order with that
 *    ID already exists, the existing result is returned immediately without
 *    running the transaction, marked `replayed` so the action doesn't repeat
 *    what follows a new sale (M30). Safe to call multiple times with the same input.
 *
 * 2. Sale number collision retry — `saleNumber` is generated outside the
 *    transaction (to avoid holding a lock). On rare concurrent inserts, two
 *    transactions may produce the same saleNumber and one will throw P2002.
 *    withSaleNumberRetry retries up to MAX_POS_ORDER_CREATE_RETRIES times with
 *    a short backoff. If a clientReferenceId was provided and the conflict was
 *    caused by a duplicate order, the existing result is returned instead.
 *
 * Called by: createPosOrderAction (server action)
 *
 * @example
 * // Offline-first: generate clientReferenceId in the client before going offline,
 * // then call this service when connectivity is restored. If the order was already
 * // created (e.g. request retried), the existing order is returned.
 * const result = await createPosOrderService(dbUser.id, {
 *   storeId,
 *   branchId,
 *   items,
 *   clientReferenceId: 'uuid-generated-on-device',
 * })
 */
export async function createPosOrderService(
  userId: string,
  orderInput: PosOrderInput
): Promise<PosOrderResult> {
  const { storeId, clientReferenceId } = orderInput
  const findExisting = clientReferenceId ? () => getPosOrderResultData(storeId, clientReferenceId) : null

  if (findExisting) {
    const existing = await findExisting()
    if (existing) return existing
  }

  return withSaleNumberRetry({
    run: () => createOrderTransaction({ channel: 'POS', actorUserId: userId, orderInput }),
    findExisting,
    maxRetries: MAX_POS_ORDER_CREATE_RETRIES,
    failureMessage: 'Failed to create POS order after retries',
  })
}
