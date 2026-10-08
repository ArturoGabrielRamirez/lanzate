/**
 * Initiate MercadoPago Connect Service
 *
 * Builds the MercadoPago OAuth authorization URL for a store to connect its
 * own MercadoPago account (marketplace split-payments). The `state` param
 * is HMAC-signed (see connect-state.ts) so the callback can trust which
 * store initiated the flow without any server-side session storage.
 */

import { OAuth } from 'mercadopago'

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig'
import { getMercadoPagoOAuthRedirectUri } from '@/features/marketplace/constants/mercadopago-oauth.constants'
import { upsertStoreMpConnectionData } from '@/features/marketplace/data/upsert-store-mp-connection.data'
import { signConnectState } from '@/features/marketplace/utils/connect-state'
import { getMarketplaceOAuthCredentials } from '@/features/marketplace/utils/get-marketplace-oauth-credentials'

export async function initiateMercadoPagoConnectService(storeId: string): Promise<string> {
  const { clientId } = getMarketplaceOAuthCredentials()
  const state = signConnectState(storeId)

  // config.accessToken isn't used by MP for this call (client_id in the
  // querystring is what identifies the app) — the SDK just requires *a*
  // MercadoPagoConfig instance to construct the client, so the platform's
  // own billing config is reused rather than inventing a placeholder token.
  const oauthClient = new OAuth(getMercadoPagoConfig())
  const authorizationUrl = oauthClient.getAuthorizationURL({
    options: {
      client_id: clientId,
      redirect_uri: getMercadoPagoOAuthRedirectUri(),
      state,
    },
  })

  // Mark PENDING immediately so the settings UI reflects "connecting..."
  // even before the seller finishes authorizing on MercadoPago's side.
  await upsertStoreMpConnectionData({ storeId, status: 'PENDING' })

  return authorizationUrl
}
