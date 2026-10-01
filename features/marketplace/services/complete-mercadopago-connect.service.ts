/**
 * Complete MercadoPago Connect Service
 *
 * Exchanges the OAuth `code` MercadoPago handed back for the seller's own
 * access/refresh tokens, fetches their account info (for the collector id
 * used to route webhooks, and the verification status shown in the UI),
 * encrypts and stores everything, and marks the connection CONNECTED.
 *
 * Called by the OAuth callback route after it verifies the signed `state`.
 */

import { Prisma } from '@prisma/client'
import { OAuth, User } from 'mercadopago'

import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig'
import { getMercadoPagoOAuthRedirectUri } from '@/features/marketplace/constants/mercadopago-oauth.constants'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { upsertStoreMpConnectionData } from '@/features/marketplace/data/upsert-store-mp-connection.data'
import { getMarketplaceOAuthCredentials } from '@/features/marketplace/utils/get-marketplace-oauth-credentials'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'

export async function completeMercadoPagoConnectService(storeId: string, code: string): Promise<void> {
  const { clientId, clientSecret } = getMarketplaceOAuthCredentials()

  const oauthClient = new OAuth(getMercadoPagoConfig())
  const tokenResponse = await oauthClient.create({
    body: {
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: getMercadoPagoOAuthRedirectUri(),
    },
  })

  if (!tokenResponse.access_token || !tokenResponse.user_id) {
    throw new Error('MercadoPago OAuth exchange did not return access_token/user_id')
  }

  const sellerConfig = getMercadoPagoConfigForToken(tokenResponse.access_token)
  const sellerUser = await new User(sellerConfig).get()

  const tokenExpiresAt = tokenResponse.expires_in
    ? new Date(Date.now() + tokenResponse.expires_in * 1000)
    : null

  try {
    await upsertStoreMpConnectionData({
      storeId,
      status: 'CONNECTED',
      mpSellerUserId: String(tokenResponse.user_id),
      accessTokenEncrypted: encryptToken(tokenResponse.access_token),
      refreshTokenEncrypted: tokenResponse.refresh_token ? encryptToken(tokenResponse.refresh_token) : null,
      tokenExpiresAt,
      publicKey: tokenResponse.public_key ?? null,
      verificationStatus: sellerUser.status?.site_status ?? null,
      connectedAt: new Date(),
    })
  } catch (error) {
    // mpSellerUserId is unique — this MercadoPago account is already
    // connected to a different store on the platform.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new Error(MARKETPLACE_ERROR_MESSAGES.ALREADY_CONNECTED)
    }
    throw error
  }
}
