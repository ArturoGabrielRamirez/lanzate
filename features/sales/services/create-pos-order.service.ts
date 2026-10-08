'use server'

import { Prisma } from '@prisma/client'

import { sleep } from '@/features/global/utils/sleep'
import { MAX_POS_ORDER_CREATE_RETRIES } from '@/features/sales/constants/pos-order'
import { getPosOrderResultData } from '@/features/sales/data/get-pos-order-result.data'
import { createPosOrderTransaction } from '@/features/sales/services/pos-order-transaction.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'

/**
 * Create POS Order Service
 *
 * Thin orchestration layer between the action and the transaction.
 * Handles two concerns before delegating to createPosOrderTransaction:
 *
 * 1. Idempotency — if `clientReferenceId` is provided and an order with that
 *    ID already exists, the existing result is returned immediately without
 *    running the transaction. Safe to call multiple times with the same input.
 *
 * 2. Sale number collision retry — `saleNumber` is generated outside the
 *    transaction (to avoid holding a lock). On rare concurrent inserts, two
 *    transactions may produce the same saleNumber and one will throw P2002.
 *    The loop retries up to MAX_POS_ORDER_CREATE_RETRIES times with a short
 *    backoff. If a clientReferenceId was provided and the conflict was caused
 *    by a duplicate order, the existing result is returned instead of retrying.
 *
 * Called by: createPosOrderAction (server action)
 * Delegates to: createPosOrderTransaction (the actual Prisma transaction)
 *
 * @example
 * // Standard usage from a server action:
 * const result = await createPosOrderService(dbUser.id, {
 *   storeId,
 *   branchId,
 *   items: [{ variantId, productId, quantity: 2, price: 100 }],
 * })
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

  if (clientReferenceId) {
    const existing = await getPosOrderResultData(storeId, clientReferenceId)
    if (existing) return existing
  }

  for (let attempt = 1; attempt <= MAX_POS_ORDER_CREATE_RETRIES; attempt++) {
    try {
      return await createPosOrderTransaction(userId, orderInput)
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        if (clientReferenceId) {
          const existing = await getPosOrderResultData(storeId, clientReferenceId)
          if (existing) return existing
        }

        if (attempt < MAX_POS_ORDER_CREATE_RETRIES) {
          await sleep(25 * attempt)
          continue
        }
      }

      throw error
    }
  }

  throw new Error('Failed to create POS order after retries')
}
