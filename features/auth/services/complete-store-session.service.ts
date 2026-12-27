import { STORE_SESSION_OTP_TYPE } from '@/features/auth/constants/store-session.constants';
import { burnStoreSessionTokenData } from '@/features/auth/data/burn-store-session-token.data';
import { completeStoreSessionQuerySchema } from '@/features/auth/schemas/store-session.schema';
import type {
  CompleteStoreSessionInput,
  StoreHost,
  StoreSessionDecision,
  StoreSessionNotice,
} from '@/features/auth/types/store-session.types';
import {
  getStoreSessionKeys,
  openStoreSessionCode,
  storeSessionStateMatches,
} from '@/features/auth/utils/store-session-code';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import { buildStoreRedirect } from '@/features/auth/utils/store-session-next';
import { buildRootHomeUrl, buildStoreHomeUrl, toKnownLocale } from '@/features/auth/utils/store-session-urls';
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';
import { routing } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

/**
 * Complete Store Session Service (step 3 of the handoff, in the store)
 *
 * Checks the sealed code against this browser's `state` and redeems the
 * Supabase token on the server, so the session cookies are the store's own.
 * Golden rule: once the code opens, the token ends consumed in this same
 * request: redeemed (step 12) or burned. Follows the table of spec 4.3.
 * Never logs the code, the token, the state or the secret.
 */
export async function completeStoreSessionService(input: CompleteStoreSessionInput): Promise<StoreSessionDecision> {
  const { requestHost, query, stateCookie, now } = input;

  const store: StoreHost | null = parseStoreHost(requestHost);

  /** "Inicio": home of the store with a notice, or the root home (no notice) when this is not a store */
  const home = (locale: string, notice: StoreSessionNotice, clearStateCookie?: boolean): StoreSessionDecision => ({
    location: store ? buildStoreHomeUrl(store.origin, locale, notice) : buildRootHomeUrl(locale),
    ...(clearStateCookie ? { clearStateCookie: true } : {}),
  });

  // 1. Invalid query
  let parsed;
  try {
    parsed = completeStoreSessionQuerySchema.validateSync(query, { stripUnknown: true });
  } catch {
    return home(routing.defaultLocale, 'store_session_failed');
  }

  // 2. `error` from `issue`: its notice. No code, and the cookie may belong to another handoff
  if (parsed.error) return home(routing.defaultLocale, parsed.error);

  // 3. No keys
  const keys = getStoreSessionKeys();
  if (!keys) return home(routing.defaultLocale, 'store_session_unavailable');

  // 4. Code that does not open
  const opened = openStoreSessionCode(parsed.code ?? '', keys, now);
  if (!opened.ok) return home(routing.defaultLocale, 'store_session_failed');

  // 5. From here the golden rule applies
  const { payload } = opened;
  const locale = toKnownLocale(payload.l);
  const burn = () => burnStoreSessionTokenData(payload.th, STORE_SESSION_OTP_TYPE);

  // 6. Code for another host (or not a store)
  if (!store || store.host !== payload.h) {
    console.error('[store-session] complete: host_mismatch');
    await burn();
    return home(locale, 'store_session_failed');
  }

  // 7. Store not visible
  let found;
  let lookupFailed = false;
  try {
    found = await findStoreBySubdomainData(store.subdomain);
  } catch {
    lookupFailed = true;
    console.error('[store-session] complete: store lookup failed');
  }
  if (lookupFailed || !found || !isStorefrontPublic(found)) {
    if (!lookupFailed) console.error('[store-session] complete: store_not_visible');
    await burn();
    return home(locale, 'store_session_failed');
  }

  // The request client can throw (missing env): the code already opened, so the token is burned before leaving
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    console.error('[store-session] complete: client creation failed');
    await burn();
    return home(locale, 'store_session_failed');
  }
  const backToStore = (): string =>
    buildStoreRedirect(payload.n, store.origin) ?? buildStoreHomeUrl(store.origin, locale);
  const currentUserId = async (): Promise<string | null> => {
    try {
      const { data } = await supabase.auth.getUser();
      return data?.user?.id ?? null;
    } catch {
      return null;
    }
  };

  // 8. No `state`, or it does not match: burn. The cookie is NOT cleared (it may be another handoff's)
  if (!stateCookie || !storeSessionStateMatches(stateCookie, payload.sh)) {
    console.error('[store-session] complete: state_mismatch');
    await burn();
    // Reload or back after a success: the cookie is gone but the store has this person's session
    if ((await currentUserId()) === payload.uid) return { location: backToStore(), clearLogoutMark: true };
    return home(locale, 'store_session_failed');
  }

  // 9. Code expired (the Supabase token may outlive it)
  if (opened.expired) {
    console.error('[store-session] complete: expired');
    await burn();
    return home(locale, 'store_session_expired', true);
  }

  // 11. The store already has this person's session
  const existingUserId = await currentUserId();
  if (existingUserId === payload.uid) {
    await burn();
    return { location: backToStore(), clearStateCookie: true, clearLogoutMark: true };
  }

  // 11b. A session of someone else: close it (local) before opening the new one
  if (existingUserId) {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      console.error('[store-session] complete: signOut of previous session failed');
    }
  }

  // 12. Redeem on the server: the cookies are written for this host
  let redeemed;
  try {
    redeemed = await supabase.auth.verifyOtp({ type: STORE_SESSION_OTP_TYPE, token_hash: payload.th });
  } catch {
    console.error('[store-session] complete: redeem threw');
    return home(locale, 'store_session_expired', true);
  }
  if (redeemed.error || !redeemed.data?.session) {
    console.error(`[store-session] complete: redeem failed code=${redeemed.error?.code ?? 'no_session'}`);
    return home(locale, 'store_session_expired', true);
  }

  // 13. Defense: the session must be of the person the code was issued for
  if (redeemed.data.user?.id !== payload.uid) {
    console.error('[store-session] complete: uid_mismatch');
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      console.error('[store-session] complete: signOut after uid mismatch failed');
    }
    return home(locale, 'store_session_failed', true);
  }

  // 14. Done
  return { location: backToStore(), clearStateCookie: true, clearLogoutMark: true };
}
