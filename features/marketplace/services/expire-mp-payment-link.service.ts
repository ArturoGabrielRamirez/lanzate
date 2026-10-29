import { Preference } from 'mercadopago'

import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'

import type { PreferenceRequest } from 'mercadopago/dist/clients/preference/commonTypes'

/**
 * Expire a Mercado Pago payment link right away, so it stops accepting money
 * (POS: a new QR for the same row or the checkout closed; storefront: the
 * order was paid in the store, cancelled or got a new link — block 2, A5).
 *
 * Best-effort, returns whether it worked: the link still expires on its own
 * at expiration_date_to, and any payment that arrives anyway is recorded by
 * the webhook with its note (block 1).
 */
export async function expireMpPaymentLinkService(storeId: string, storeOwnerId: string, preferenceId: string): Promise<boolean> {
  try {
    const { accessToken } = await resolveSellerCheckoutCredentialsService(storeId, storeOwnerId, 0)
    // MP's real PATCH endpoint accepts a partial body, but the SDK's type
    // reuses the (fully-required) create body — this cast documents that
    // mismatch rather than fetching the preference just to satisfy it.
    const partialUpdate = { expires: true, expiration_date_to: new Date().toISOString() } as unknown as PreferenceRequest
    await new Preference(getMercadoPagoConfigForToken(accessToken)).update({ id: preferenceId, updatePreferenceRequest: partialUpdate })
    return true
  } catch {
    return false
  }
}
