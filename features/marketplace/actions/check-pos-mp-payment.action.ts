'use server'

import { MerchantOrder, Payment } from 'mercadopago'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import type { PosMpPaymentStatus } from '@/features/marketplace/types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function checkPosMpPaymentAction(
  storeId: string,
  preferenceId: string,
  externalReference: string,
): Promise<ServerResponse<PosMpPaymentStatus>> {
  return actionWrapper<PosMpPaymentStatus>(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id)
    const ownerId = accessContext.store.ownerId

    const credentials = await resolveSellerCheckoutCredentialsService(storeId, ownerId, 0)
    const config = getMercadoPagoConfigForToken(credentials.accessToken)

    // Primary: search payments by external_reference — reflected immediately after approval
    const paymentSearch = await new Payment(config).search({
      options: { external_reference: externalReference },
    })
    const approvedPayment = (paymentSearch.results ?? []).find((p) => p.status === 'approved')
    if (approvedPayment) {
      return formatSuccess('', {
        status: 'paid' as const,
        paidAmount: approvedPayment.transaction_amount ?? 0,
        mpPaymentId: approvedPayment.id?.toString(),
      })
    }

    // Fallback: merchant orders by preference_id (may lag a few seconds)
    const orderSearch = await new MerchantOrder(config).search({
      options: { preference_id: preferenceId },
    })
    const paidOrder = (orderSearch.elements ?? []).find(
      (o) =>
        o.order_status === 'paid' ||
        (o.paid_amount != null && o.total_amount != null && o.paid_amount >= o.total_amount),
    )
    // Without the payment's id the sale could not be refunded or traced, so
    // "paid" needs an approved payment of the merchant order
    const orderPayment = paidOrder?.payments?.find((p) => p.status === 'approved' && p.id != null)
    if (paidOrder && orderPayment) {
      return formatSuccess('', {
        status: 'paid' as const,
        paidAmount: paidOrder.paid_amount ?? 0,
        mpPaymentId: String(orderPayment.id),
      })
    }

    return formatSuccess('', { status: 'pending' as const, paidAmount: 0 })
  })
}
