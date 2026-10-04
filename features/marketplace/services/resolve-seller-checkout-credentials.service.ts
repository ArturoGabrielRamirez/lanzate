/**
 * Resolve Seller Checkout Credentials Service
 *
 * Given an order's store, resolves what the storefront checkout needs to
 * charge MercadoPago directly to the seller's own connected account: their
 * decrypted access token, plus the platform's marketplace_fee for this
 * order (computed from the store owner's current plan).
 *
 * Throws MARKETPLACE_ERROR_MESSAGES.NOT_CONNECTED if the store hasn't
 * connected MercadoPago — callers (checkout preference creation) should
 * treat this as a hard stop, not a fallback to any shared account.
 */

import { AccountType } from '@prisma/client'

import { MARKETPLACE_COMMISSION_BY_PLAN } from '@/features/marketplace/constants/commission.constants'
import { MARKETPLACE_ERROR_MESSAGES } from '@/features/marketplace/constants/messages'
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data'
import { decryptToken } from '@/features/marketplace/utils/token-encryption'
import { getUserSubscriptionData } from '@/features/subscriptions/data'

export interface SellerCheckoutCredentials {
  accessToken: string
  marketplaceFee: number
}

export async function resolveSellerCheckoutCredentialsService(
  storeId: string,
  storeOwnerId: string,
  orderTotal: number
): Promise<SellerCheckoutCredentials> {
  const connection = await getStoreMpConnectionData(storeId)

  if (!connection || connection.status !== 'CONNECTED' || !connection.accessTokenEncrypted) {
    throw new Error(MARKETPLACE_ERROR_MESSAGES.NOT_CONNECTED)
  }

  const accessToken = decryptToken(connection.accessTokenEncrypted)

  const subscription = await getUserSubscriptionData(storeOwnerId)
  const accountType = subscription?.accountType ?? AccountType.FREE
  const commissionRate = MARKETPLACE_COMMISSION_BY_PLAN[accountType]

  // MercadoPago expects marketplace_fee as an absolute currency amount.
  const marketplaceFee = Math.round(orderTotal * commissionRate * 100) / 100

  return { accessToken, marketplaceFee }
}
