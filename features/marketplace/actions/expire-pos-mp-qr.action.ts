'use server'

import { Preference } from 'mercadopago'


import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

import type { PreferenceRequest } from 'mercadopago/dist/clients/preference/commonTypes'

/**
 * Expires a POS QR preference right away (audit point C): called when the
 * cashier generates a new QR for the same row (amount changed, manual
 * refresh) or closes the checkout without paying, so the old QR stops
 * accepting money the instant nobody is waiting for it — instead of staying
 * payable until its natural TTL (MP_QR_TTL_MS).
 *
 * Best-effort: a failure here (store disconnected, MP unreachable) is not
 * surfaced to the cashier — the preference still expires on its own at
 * expiration_date_to, and the server verifies every payment before charging
 * a sale regardless (verifyPosMpPaymentsService).
 */
export async function expirePosMpQrAction(storeId: string, preferenceId: string): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id)
    const ownerId = accessContext.store.ownerId

    try {
      const { accessToken } = await resolveSellerCheckoutCredentialsService(storeId, ownerId, 0)
      const now = new Date().toISOString()
      // MP's real PATCH endpoint accepts a partial body, but the SDK's type
      // reuses the (fully-required) create body — this cast documents that
      // mismatch rather than fetching the preference just to satisfy it.
      const partialUpdate = { expires: true, expiration_date_to: now } as unknown as PreferenceRequest
      await new Preference(getMercadoPagoConfigForToken(accessToken)).update({
        id: preferenceId,
        updatePreferenceRequest: partialUpdate,
      })
    } catch {
      // Best-effort — see function doc.
    }

    return formatSuccess('', null)
  })
}
