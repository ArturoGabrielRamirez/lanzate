import {
  MAX_STORE_SESSION_ISSUES_PER_USER,
  MAX_STORE_SESSION_STARTS_PER_IP,
  STORE_SESSION_RATE_SCOPES,
  STORE_SESSION_RATE_WINDOW_MS,
} from '@/features/auth/constants/store-session.constants';
import type { StoreSessionRateScope } from '@/features/auth/types/store-session.types';
import { hitPublicRateLimitData } from '@/features/global/data/hit-public-rate-limit.data';
import { getClientIpHash } from '@/features/storefront/orders/utils/client-ip-hash';

const LIMITS: Record<StoreSessionRateScope, number> = {
  [STORE_SESSION_RATE_SCOPES.start]: MAX_STORE_SESSION_STARTS_PER_IP,
  [STORE_SESSION_RATE_SCOPES.issue]: MAX_STORE_SESSION_ISSUES_PER_USER,
};

/**
 * Rate limit of the store session handoff (4.0.6).
 *
 * - `start`: per IP (`getClientIpHash()`, ignores `keyHash`). Without
 *   ORDER_IP_HASH_SECRET or without an IP (local, tests) it does not count.
 * - `issue`: per account; the caller passes `sha256(user.id)` in hex as `keyHash`.
 *
 * If the counter table fails the guard lets the request through and logs:
 * what authorizes the handoff is the session and the `state`, the limit is
 * only a protection, and blocking every store login because a counter table
 * is down would be worse (T14). Different from guardStorefrontMpActionService,
 * which lets the action fail.
 */
export async function guardStoreSessionRateService(
  scope: StoreSessionRateScope,
  keyHash?: string,
): Promise<'ok' | 'limited'> {
  try {
    const key = scope === STORE_SESSION_RATE_SCOPES.start ? await getClientIpHash() : (keyHash ?? null);
    if (!key) return 'ok';

    const hits = await hitPublicRateLimitData({ scope, keyHash: key, windowMs: STORE_SESSION_RATE_WINDOW_MS });
    return hits > LIMITS[scope] ? 'limited' : 'ok';
  } catch {
    console.error('[store-session] rate limit unavailable');
    return 'ok';
  }
}
