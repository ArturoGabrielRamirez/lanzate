'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { findPosCheckoutSettingsData } from '@/features/sales/data/find-pos-checkout-settings.data'
import { CHECKOUT_SETTINGS_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

/**
 * Get POS Checkout Settings Action
 *
 * The checkout settings the POS needs (minimum amount, fiado, multiple payments,
 * reservations). Same control as the POS store list: the owner or an employee
 * with `can_create_orders`. Read-only: it never creates the settings row.
 * getStoreCheckoutSettingsAction stays owner-only for the settings screens.
 */
export async function getPosCheckoutSettingsAction(
  storeId: string,
): Promise<ServerResponse<CheckoutSettingsRow>> {
  return actionWrapper<CheckoutSettingsRow>(async () => {
    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_orders')

    const settings = await findPosCheckoutSettingsData(storeId)

    return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.FETCHED, settings)
  })
}
