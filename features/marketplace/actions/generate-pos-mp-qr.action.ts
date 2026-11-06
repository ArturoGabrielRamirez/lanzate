'use server'

import { nanoid } from 'nanoid'
import QRCode from 'qrcode'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { MP_QR_EXTERNAL_REFERENCE_PREFIX, MP_QR_TTL_MS } from '@/features/marketplace/constants/pos-qr.constants'
import { createMpPaymentLinkService } from '@/features/marketplace/services/create-mp-payment-link.service'
import type { MpPosQrData } from '@/features/marketplace/types/marketplace.types'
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

    const externalReference = `${MP_QR_EXTERNAL_REFERENCE_PREFIX}:${storeId}:${nanoid()}`

    let link: { preferenceId: string; initPoint: string }
    try {
      // The QR stops accepting payments when the screen stops waiting for it
      link = await createMpPaymentLinkService({
        storeId,
        storeOwnerId: ownerId,
        amount,
        title: 'Pago en local',
        itemId: storeId,
        externalReference,
        expiresAt: new Date(Date.now() + MP_QR_TTL_MS),
      })
    } catch (error) {
      // Store is not MP-connected — return null so UI shows static fallback
      if (error instanceof Error && error.message === MARKETPLACE_ERROR_MESSAGES.NOT_CONNECTED) {
        return formatSuccess('marketplace.success.posQr', null)
      }
      throw error
    }

    const qrDataUrl = await QRCode.toDataURL(link.initPoint, { width: 280, margin: 1 })

    return formatSuccess('marketplace.success.posQr', { qrDataUrl, preferenceId: link.preferenceId, externalReference })
  })
}
