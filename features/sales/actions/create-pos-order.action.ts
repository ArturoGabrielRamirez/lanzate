'use server'

import { revalidatePath } from 'next/cache'

import { requireAuth } from '@/features/auth/utils'
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { fireLog } from '@/features/global/utils/fire-log'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import {
  ORDER_ERROR_MESSAGES,
  ORDER_SUCCESS_MESSAGES,
} from '@/features/sales/constants/messages'
import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Create POS Order Action
 *
 * Entry point para crear una orden de POS. Valida autenticación + schema Yup,
 * luego delega al service que ejecuta la transacción completa.
 *
 * After order creation, snapshots the alias/aliasMp/paymentLink from the
 * payment methods in use into OrderPayment.metadata for each TRANSFER and
 * MERCADOPAGO payment. This preserves the collection data at the time of sale.
 * A replay of an existing sale skips that, the activity log and the
 * notification: they already happened when it was created (M30).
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
 *   Requiere "Envíos/retiros sin pago" (payLaterEnabled, M17).
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID
 *
 * 'RESERVED'
 *   Crea InventoryReservations. Opcionalmente acepta `payments[]` para registrar una seña.
 *   Sin "Envíos/retiros sin pago", la seña es obligatoria (M17).
 *   Resultado: lifecycleStatus=OPEN, paymentStatus=UNPAID | PARTIALLY_PAID
 *
 * 'PREORDER'
 *   Se rechaza (M17): la pantalla no lo ofrece y no hay forma de resolverlo
 *   cuando llega stock (ver ALL_CHECKOUT_MODES).
 */
export async function createPosOrderAction(
  input: PosOrderInput
): Promise<ServerResponse<PosOrderResult>> {
  return actionWrapper<PosOrderResult>(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    // Only the validated value reaches the service: unknown fields (e.g. a client
    // eventPrice, taxRate or shippingTotal) are stripped — the server prices everything.
    const data = await posOrderSchema.validate(input, { abortEarly: false, stripUnknown: true }) as PosOrderInput

    const accessContext = await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    // Freezes NEW sales (owner or employee) the moment the owner requests
    // account deletion — not just for the owner's own session, which the
    // route gate already covers. Existing-order actions (payments,
    // fulfillment, cancellation, refunds) don't call this and stay usable,
    // so the grace period's "wind down what's open" intent still holds.
    if (await isStoreOwnerPendingDeletionData(data.storeId, dbUser.id)) {
      throw new Error(ORDER_ERROR_MESSAGES.STORE_OWNER_PENDING_DELETION)
    }

    let result: PosOrderResult
    try {
      result = await createPosOrderService(dbUser.id, data, getCashActorContext(accessContext))
    } catch (error) {
      // Business-rule rejections carry i18n values (product name, missing amount…)
      if (error instanceof PosOrderError) return formatError(error.message, error.messageValues)
      throw error
    }

    // A retry of a sale that already exists (double submit, offline replay) gets
    // the saved sale back: its snapshot, log and notification already happened (M30)
    if (!result.replayed) {
      // Snapshot alias/aliasMp/paymentLink into OrderPayment.metadata for TRANSFER/MERCADOPAGO
      try {
        await snapshotPaymentAliasData(result.orderId)
      } catch (e) {
        // Non-critical: snapshot failure should not fail the order creation
        console.error('[createPosOrderAction] Alias snapshot error:', e)
      }

      fireLog({
        userId: dbUser.id,
        storeId: data.storeId,
        action: ACTIVITY_ACTIONS.ORDER_CREATED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: result.orderId,
        details: 'Order created via POS',
        detail: { key: 'orderCreatedViaPos' },
      })

      fireNotification({
        storeId: data.storeId,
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
    }

    revalidatePath('/[locale]/new-sale', 'page')

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CREATED, result)
  })
}
