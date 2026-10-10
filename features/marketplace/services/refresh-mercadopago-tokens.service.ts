/**
 * Refresh MercadoPago Tokens Service
 *
 * Renews every CONNECTED store's access token that's within the refresh
 * window of expiring (see MP_TOKEN_REFRESH_WINDOW_DAYS), using the stored
 * refresh token. A connection that fails to refresh is marked
 * NEEDS_REAUTH so the settings UI can prompt the seller to reconnect
 * instead of checkout silently failing later with a stale token.
 *
 * Mirrors the other day-30 cleanup crons: one store's failure doesn't
 * block the rest of the batch.
 *
 * Called only by the /api/marketplace/mercadopago/refresh-tokens cron
 * endpoint.
 */

import { OAuth } from 'mercadopago'

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig'
import { findConnectionsDueForRefreshData } from '@/features/marketplace/data/find-connections-due-for-refresh.data'
import { findStoreReauthInfoData } from '@/features/marketplace/data/find-store-reauth-info.data'
import { upsertStoreMpConnectionData } from '@/features/marketplace/data/upsert-store-mp-connection.data'
import { notifyMpNeedsReauthService } from '@/features/marketplace/services/notify-mp-needs-reauth.service'
import { getMarketplaceOAuthCredentials } from '@/features/marketplace/utils/get-marketplace-oauth-credentials'
import { decryptToken, encryptToken } from '@/features/marketplace/utils/token-encryption'

export interface RefreshMercadoPagoTokensResult {
  refreshedCount: number;
  refreshedStoreIds: string[];
  failedStoreIds: string[];
}

export async function refreshMercadoPagoTokensService(): Promise<RefreshMercadoPagoTokensResult> {
  const dueConnections = await findConnectionsDueForRefreshData()
  const { clientId, clientSecret } = getMarketplaceOAuthCredentials()

  const refreshedStoreIds: string[] = []
  const failedStoreIds: string[] = []

  for (const connection of dueConnections) {
    try {
      if (!connection.refreshTokenEncrypted) {
        throw new Error('Connection is missing a refresh token')
      }

      const refreshToken = decryptToken(connection.refreshTokenEncrypted)
      const oauthClient = new OAuth(getMercadoPagoConfig())
      const tokenResponse = await oauthClient.refresh({
        body: { client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken },
      })

      if (!tokenResponse.access_token) {
        throw new Error('Refresh did not return a new access_token')
      }

      const tokenExpiresAt = tokenResponse.expires_in
        ? new Date(Date.now() + tokenResponse.expires_in * 1000)
        : null

      await upsertStoreMpConnectionData({
        storeId: connection.storeId,
        status: 'CONNECTED',
        accessTokenEncrypted: encryptToken(tokenResponse.access_token),
        refreshTokenEncrypted: tokenResponse.refresh_token
          ? encryptToken(tokenResponse.refresh_token)
          : connection.refreshTokenEncrypted,
        tokenExpiresAt,
      })

      refreshedStoreIds.push(connection.storeId)
    } catch (error) {
      failedStoreIds.push(connection.storeId)
      console.error(
        `[refreshMercadoPagoTokensService] Failed to refresh store ${connection.storeId}:`,
        error
      )
      await upsertStoreMpConnectionData({ storeId: connection.storeId, status: 'NEEDS_REAUTH' }).catch(
        (updateError) =>
          console.error(
            `[refreshMercadoPagoTokensService] Also failed to mark store ${connection.storeId} as NEEDS_REAUTH:`,
            updateError
          )
      )

      findStoreReauthInfoData(connection.storeId)
        .then((info) => {
          if (!info) return
          return notifyMpNeedsReauthService(info)
        })
        .catch((e) =>
          console.error(
            `[refreshMercadoPagoTokensService] NEEDS_REAUTH notification error for store ${connection.storeId}:`,
            e
          )
        )
    }
  }

  return {
    refreshedCount: refreshedStoreIds.length,
    refreshedStoreIds,
    failedStoreIds,
  }
}
