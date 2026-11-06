'use server'

import { getPosOrderResultData } from '@/features/sales/data/get-pos-order-result.data'
import { createOrderTransaction } from '@/features/sales/services/create-order-transaction.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'
import { withOrderReplayGuard } from '@/features/sales/utils/with-order-replay-guard'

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
 * 2. Concurrent duplicates — the sale number is taken inside the transaction
 *    (M31), so it never collides. withOrderReplayGuard handles what still can:
 *    the same clientReferenceId submitted twice at once (the order that won is
 *    returned) and the same MercadoPago payment captured by two tills at once
 *    (the sale runs once more and verification rejects the payment).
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

  return withOrderReplayGuard({
    run: () => createOrderTransaction({ channel: 'POS', actorUserId: userId, orderInput }),
    findExisting,
  })
}
