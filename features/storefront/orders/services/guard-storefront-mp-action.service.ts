import { checkBotId } from 'botid/server'

import { hitPublicRateLimitData } from '@/features/global/data/hit-public-rate-limit.data'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import {
  MAX_MP_LINK_REQUESTS_PER_IP,
  MAX_MP_RETURN_CHECKS_PER_IP,
  STOREFRONT_MP_RATE_LIMIT_WINDOW_MS,
} from '@/features/storefront/orders/constants/order-limits.constants'
import { getClientIpHash } from '@/features/storefront/orders/utils/client-ip-hash'

const LIMITS = {
  'storefront-mp-link': MAX_MP_LINK_REQUESTS_PER_IP,
  'storefront-mp-return': MAX_MP_RETURN_CHECKS_PER_IP,
} as const

export type StorefrontMpActionScope = keyof typeof LIMITS

/**
 * Gate for the storefront's public Mercado Pago actions (A5): "Pagar con
 * Mercado Pago" and the return check spend the store's MP token without a
 * session, so they get the checkout's invisible bot check (BotID) and a
 * per-IP limit per hour. Returns the error to show, or null to go on.
 *
 * Without ORDER_IP_HASH_SECRET or a forwarded IP (local, tests) the per-IP
 * limit is skipped, like the order limits (block 3); BotID always says human
 * under `next dev`.
 */
export async function guardStorefrontMpActionService(scope: StorefrontMpActionScope): Promise<string | null> {
  const verification = await checkBotId()
  if (verification.isBot) return GUEST_ORDER_ERROR_MESSAGES.BOT_DETECTED

  const keyHash = await getClientIpHash()
  if (!keyHash) return null

  const hits = await hitPublicRateLimitData({ scope, keyHash, windowMs: STOREFRONT_MP_RATE_LIMIT_WINDOW_MS })
  return hits > LIMITS[scope] ? GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_MP_REQUESTS : null
}
