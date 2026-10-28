'use server'

import { Preference } from 'mercadopago'
import { nanoid } from 'nanoid'
import QRCode from 'qrcode'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { MP_QR_EXTERNAL_REFERENCE_PREFIX, MP_QR_TTL_MS } from '@/features/marketplace/constants/pos-qr.constants'
import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import type { MpPosQrData } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * Generates a dynamic QR code (as a base64 data URL) for a POS payment row.
 *
 * Returns payload: null when the store has no active MP connection — the
 * caller should fall back to the static collection card.
 */
export async function generatePosMpQrAction(
  storeId: string,
  amount: number,
): Promise<ServerResponse<MpPosQrData | null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(MARKETPLACE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id)
    const ownerId = accessContext.store.ownerId

    let accessToken: string
    let marketplaceFee: number
    try {
      const credentials = await resolveSellerCheckoutCredentialsService(storeId, ownerId, amount)
      accessToken = credentials.accessToken
      marketplaceFee = credentials.marketplaceFee
    } catch {
      // Store is not MP-connected — return null so UI shows static fallback
      return formatSuccess('marketplace.success.posQr', null)
    }

    const preferenceClient = new Preference(getMercadoPagoConfigForToken(accessToken))
    const notificationUrl = process.env.MP_WEBHOOK_URL ?? undefined
    const externalReference = `${MP_QR_EXTERNAL_REFERENCE_PREFIX}:${storeId}:${nanoid()}`
    const now = new Date()

    const preference = await preferenceClient.create({
      body: {
        items: [{ id: storeId, title: 'Pago en local', quantity: 1, unit_price: amount }],
        notification_url: notificationUrl,
        marketplace_fee: marketplaceFee,
        external_reference: externalReference,
        // The QR stops accepting payments when the screen stops waiting for it
        expires: true,
        expiration_date_from: now.toISOString(),
        expiration_date_to: new Date(now.getTime() + MP_QR_TTL_MS).toISOString(),
      },
    })

    const initPoint =
      (preference.init_point as string | undefined) ??
      (preference.sandbox_init_point as string | undefined)

    if (!initPoint) throw new Error('MercadoPago did not return a checkout URL')

    const preferenceId = preference.id
    if (!preferenceId) throw new Error('MercadoPago did not return a preference ID')

    const qrDataUrl = await QRCode.toDataURL(initPoint, { width: 280, margin: 1 })

    return formatSuccess('marketplace.success.posQr', { qrDataUrl, preferenceId, externalReference })
  })
}
