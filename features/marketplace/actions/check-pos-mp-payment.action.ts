'use server'

import { MerchantOrder } from 'mercadopago'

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
): Promise<ServerResponse<PosMpPaymentStatus>> {
  return actionWrapper<PosMpPaymentStatus>(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id)
    const ownerId = accessContext.store.ownerId

    const credentials = await resolveSellerCheckoutCredentialsService(storeId, ownerId, 0)

    const merchantOrderClient = new MerchantOrder(
      getMercadoPagoConfigForToken(credentials.accessToken),
    )

    const response = await merchantOrderClient.search({
      options: { preference_id: preferenceId },
    })

    const elements = response.elements ?? []
    const paidOrder = elements.find(
      (o) =>
        o.order_status === 'paid' ||
        (o.paid_amount != null && o.total_amount != null && o.paid_amount >= o.total_amount),
    )

    if (paidOrder) {
      return formatSuccess('', { status: 'paid' as const, paidAmount: paidOrder.paid_amount ?? 0 })
    }

    return formatSuccess('', { status: 'pending' as const, paidAmount: 0 })
  })
}
