'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import {
  ORDER_ERROR_MESSAGES,
  ORDER_SUCCESS_MESSAGES,
} from '@/features/sales/constants/messages'
import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'
import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data'
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Create POS Order Action
 *
 * Entry point para crear una orden de POS. Valida autenticación + schema Yup,
 * luego delega al service que ejecuta la transacción completa.
 *
 * After order creation, snapshots the alias/aliasMp/paymentLink from the branch's
 * configured payment methods into OrderPayment.metadata for each TRANSFER and
 * MERCADOPAGO payment. This preserves the collection data at the time of sale.
 *
 * ─── checkoutMode ──────────────────────────────────────────────────────────
 *
 * 'PAID' (default)
 *   Pago capturado al instante. Stock deducido. Fulfillment completado (PICKUP inmediato).
 *   Si no se proveen `payments[]`, se crea un pago CASH por el total completo.
 *   Resultado: lifecycleStatus=COMPLETED, paymentStatus=PAID
 *
 * 'UNPAID'
 *   Orden guardada abierta. Sin movimiento de stock. Sin pago registrado.
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID
 *
 * 'RESERVED'
 *   Crea InventoryReservations. Opcionalmente acepta `payments[]` para registrar una seña.
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID | PARTIALLY_PAID
 *
 * 'PREORDER'
 *   Para productos que aún no tienen stock en el local.
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=PAID | UNPAID
 *
 * 'QUOTE'
 *   Cotización sin efectos en inventario ni pagos.
 *   Resultado: lifecycleStatus=QUOTE, paymentStatus=UNPAID
 */
export async function createPosOrderAction(
  input: PosOrderInput
): Promise<ServerResponse<PosOrderResult>> {
  return actionWrapper<PosOrderResult>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_orders')

    // Freezes NEW sales (owner or employee) the moment the owner requests
    // account deletion — not just for the owner's own session, which the
    // route gate already covers. Existing-order actions (payments,
    // fulfillment, cancellation, refunds) don't call this and stay usable,
    // so the grace period's "wind down what's open" intent still holds.
    if (await isStoreOwnerPendingDeletionData(input.storeId, dbUser.id)) {
      throw new Error(ORDER_ERROR_MESSAGES.STORE_OWNER_PENDING_DELETION)
    }

    await posOrderSchema.validate(input, { abortEarly: false })

    const result = await createPosOrderService(dbUser.id, input)

    // Snapshot alias/aliasMp/paymentLink into OrderPayment.metadata for TRANSFER/MERCADOPAGO
    try {
      const hasTransfer = input.payments?.some((p) => p.method === 'TRANSFER') ?? false

      if (hasTransfer) {
        const branchMethods = await getBranchPaymentMethodsData(input.branchId)
        const transferConfig = branchMethods.find((m) => m.method === 'TRANSFER')

        await snapshotPaymentAliasData(result.orderId, transferConfig, undefined)
      }
    } catch (e) {
      // Non-critical: snapshot failure should not fail the order creation
      console.error('[createPosOrderAction] Alias snapshot error:', e)
    }

    try {
      void insertActivityLog({
        userId: dbUser.id,
        storeId: input.storeId,
        action: ACTIVITY_ACTIONS.ORDER_CREATED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: result.orderId,
        details: 'Order created via POS',
      })
    } catch (e) {
      console.error('[createPosOrderAction] Activity log error:', e)
    }

    fireNotification({
      storeId: input.storeId,
      type: 'ORDER_RECEIVED',
      payload: {
        orderId: result.orderId,
        orderNumber: String(result.saleNumber),
        channel: 'POS',
        total: result.total,
      },
      permission: 'can_update_orders',
      excludeUserId: dbUser.id,
    })

    revalidatePath('/[locale]/new-sale', 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}
