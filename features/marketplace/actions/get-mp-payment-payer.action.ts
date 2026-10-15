'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { getMpPaymentPayerService, type MpPaymentPayer } from '@/features/marketplace/services/get-mp-payment-payer.service'
import { getOrderStoreIdData } from '@/features/sales/data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

export async function getMpPaymentPayerAction(
  orderId: string,
  mpPaymentId: string,
): Promise<ServerResponse<MpPaymentPayer>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const storeId = await getOrderStoreIdData(orderId)
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    await requireStoreAccessForAction(storeId, dbUser.id)

    const payer = await getMpPaymentPayerService(storeId, mpPaymentId)

    return formatSuccess('', payer)
  })
}
