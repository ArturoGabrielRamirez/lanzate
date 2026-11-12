'use server'

import { requireAuth } from '@/features/auth/utils'
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { ORDER_ERROR_MESSAGES, ORDER_SUCCESS_MESSAGES } from '@/features/sales/constants/messages'
import { getOrderStoreIdData } from '@/features/sales/data'
import { getOrderLocalRefundableAmountData } from '@/features/sales/data/get-order-local-refundable-amount.data'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import type { CancelOrderActionInput } from '@/features/sales/types/order-creation.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

export async function cancelOrderAction(
  input: CancelOrderActionInput
): Promise<ServerResponse<{ orderId: string; depositRefunded: boolean }>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(input.orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_orders')

    // Money charged in person, if any is left to decide on (the "seña al
    // cancelar" bajo): deciding what happens to it needs can_process_refunds
    // too, whichever way it goes — the service re-checks the amount and the
    // decision again under its own lock, this is only the permission gate
    const localAmount = await getOrderLocalRefundableAmountData(prisma, input.orderId)
    if (localAmount.greaterThan(0)) {
      if (!accessContext.isOwner && !accessContext.permissions.can_process_refunds) {
        throw new Error(ORDER_ERROR_MESSAGES.CANCEL_NEEDS_REFUND_PERMISSION)
      }
      if (!input.depositDecision) throw new Error(ORDER_ERROR_MESSAGES.DEPOSIT_DECISION_REQUIRED)
      if (input.depositDecision === 'KEEP' && !input.depositKeptReason?.trim()) {
        throw new Error(ORDER_ERROR_MESSAGES.DEPOSIT_KEPT_REASON_REQUIRED)
      }
    }

    const depositRefunded = localAmount.greaterThan(0) && input.depositDecision === 'REFUND'

    const order = await cancelOrderService({
      orderId: input.orderId,
      cancelledByUserId: dbUser.id,
      reasonCode: input.reasonCode,
      reasonText: input.reasonText,
      stockReturnMode: input.stockReturnMode,
      itemIds: input.itemIds,
      depositDecision: localAmount.lessThanOrEqualTo(0)
        ? undefined
        : depositRefunded
          ? {
              choice: 'REFUND',
              // Cash registers (§4.10): only the two known sources; the service
              // ignores it with "Sin cajas"
              cashSource: input.cashSource === 'CASH_DRAWER' || input.cashSource === 'OUTSIDE_DRAWER' ? input.cashSource : null,
            }
          : { choice: 'KEEP', reason: input.depositKeptReason!.trim() },
      cashActor: getCashActorContext(accessContext),
    })

    fireNotification({
      storeId: order.storeId,
      type: 'ORDER_CANCELLED',
      payload: {
        orderId: order.id,
        orderNumber: String(order.saleNumber),
        reasonCode: input.reasonCode,
      },
      permission: 'can_update_orders',
      excludeUserId: dbUser.id,
    })

    if (depositRefunded) {
      fireNotification({
        storeId: order.storeId,
        type: 'REFUND_PROCESSED',
        payload: {
          orderId: order.id,
          orderNumber: String(order.saleNumber),
          amount: localAmount.toNumber(),
        },
        permission: 'can_process_refunds',
        excludeUserId: dbUser.id,
      })
    }

    return formatSuccess(ORDER_SUCCESS_MESSAGES.CANCELLED, { orderId: order.id, depositRefunded })
  })
}

