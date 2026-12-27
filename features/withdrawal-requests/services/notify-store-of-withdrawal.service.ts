import { WithdrawalRequestStoreEmail } from '@/features/global/components/email-templates/WithdrawalRequestStoreEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { findStoreOwnerEmailData } from '@/features/withdrawal-requests/data/find-store-owner-email.data'
import type { CreateWithdrawalRequestResult } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { buildWithdrawalPanelUrl } from '@/features/withdrawal-requests/utils/build-withdrawal-panel-url'

/**
 * Tells the store about a new withdrawal request: a notification for the owner
 * and the employees who can update orders, and an email to the owner.
 *
 * Only a **verified** request notifies (an order was found and its email is the
 * buyer's), and only the first time: an unverified one waits, silently, in the
 * "Sin pedido asociado" list, and a repeated request just returns the buyer's
 * code. Never throws: the request is already saved, a failed alert only gets logged.
 */
export async function notifyStoreOfWithdrawalService(request: CreateWithdrawalRequestResult): Promise<void> {
  if (!request.verified || request.replayed) return

  fireNotification({
    storeId: request.storeId,
    type: 'WITHDRAWAL_REQUESTED',
    payload: {
      requestId: request.requestId,
      code: request.code,
      orderNumber: request.orderNumber === null ? '-' : String(request.orderNumber).padStart(4, '0'),
      customerName: request.customerName,
    },
    permission: 'can_update_orders',
  })

  try {
    const ownerEmail = await findStoreOwnerEmailData(request.storeId)
    if (!ownerEmail) return
    await sendEmail({
      to: ownerEmail,
      subject: `Solicitud de arrepentimiento ${request.code} en ${request.storeName}`,
      react: WithdrawalRequestStoreEmail({
        storeName: request.storeName,
        code: request.code,
        customerName: request.customerName,
        customerEmail: request.customerEmail,
        orderNumber: request.orderNumber,
        isLate: request.isLate,
        panelUrl: buildWithdrawalPanelUrl(request.storeSubdomain, request.requestId),
      }),
    })
  } catch (error) {
    console.error(`[notifyStoreOfWithdrawalService] request ${request.requestId}:`, error instanceof Error ? error.message : error)
  }
}
