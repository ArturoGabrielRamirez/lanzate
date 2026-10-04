/**
 * Get MercadoPago Connection Status Service
 *
 * Returns the store's current connection summary for the settings UI. When
 * the connection is CONNECTED, also refreshes `verificationStatus` with a
 * live `GET /users/me` call against MercadoPago — there's no dedicated
 * polling cron for this (see MP_TOKEN_REFRESH_WINDOW_DAYS, which is only
 * about token expiry), it just happens whenever the owner looks at the
 * settings page.
 */

import { User } from 'mercadopago'

import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import { upsertStoreMpConnectionData } from '@/features/marketplace/data/upsert-store-mp-connection.data'
import type { StoreMpConnectionSummary } from '@/features/marketplace/types/marketplace.types'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'

import type { StoreMercadoPagoConnection } from '@prisma/client'

function toSummary(connection: StoreMercadoPagoConnection): StoreMpConnectionSummary {
  return {
    status: connection.status,
    mpSellerUserId: connection.mpSellerUserId,
    verificationStatus: connection.verificationStatus,
    connectedAt: connection.connectedAt,
    tokenExpiresAt: connection.tokenExpiresAt,
  }
}

export async function getMercadoPagoConnectionStatusService(
  storeId: string
): Promise<StoreMpConnectionSummary> {
  const connection = await getStoreMpConnectionData(storeId)

  if (!connection) {
    return {
      status: 'DISCONNECTED',
      mpSellerUserId: null,
      verificationStatus: null,
      connectedAt: null,
      tokenExpiresAt: null,
    }
  }

  if (connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    return toSummary(connection)
  }

  try {
    const accessToken = decryptToken(connection.accessTokenEncrypted)
    const sellerUser = await new User(getMercadoPagoConfigForToken(accessToken)).get()
    const verificationStatus = sellerUser.status?.site_status ?? connection.verificationStatus

    const updated = await upsertStoreMpConnectionData({
      storeId,
      status: 'CONNECTED',
      verificationStatus,
    })

    return toSummary(updated)
  } catch (error) {
    // Live check failed (token invalid/expired, MP API down, etc.) — fall
    // back to whatever was last stored rather than breaking the settings page.
    console.error(
      `[getMercadoPagoConnectionStatusService] Live verification check failed for store ${storeId}:`,
      error
    )
    return toSummary(connection)
  }
}
