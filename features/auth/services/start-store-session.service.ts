import { STORE_SESSION_NOTICE_PARAM, STORE_SESSION_RATE_SCOPES } from '@/features/auth/constants/store-session.constants';
import { startStoreSessionQuerySchema } from '@/features/auth/schemas/store-session.schema';
import { guardStoreSessionRateService } from '@/features/auth/services/guard-store-session-rate.service';
import type {
  StartStoreSessionInput,
  StoreHost,
  StoreSessionDecision,
} from '@/features/auth/types/store-session.types';
import {
  generateStoreSessionState,
  getStoreSessionKeys,
  hashStoreSessionState,
} from '@/features/auth/utils/store-session-code';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import { buildStoreRedirect, sanitizeStoreSessionNext } from '@/features/auth/utils/store-session-next';
import {
  buildStoreHomeUrl,
  buildStoreSessionIssueUrl,
  getStoreSessionAppOrigin,
  toKnownLocale,
} from '@/features/auth/utils/store-session-urls';
import { buildLegacyStorefrontAuthUrl } from '@/features/storefront/utils/storefront-auth-url';
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';
import { routing } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

// Logged once per process, not per request
let missingSecretLogged = false;

/**
 * The link of today: login on the root, the buyer comes back to the store as
 * a guest. Safe because the root login checks `redirect` again with
 * resolveAuthRedirect. Used when the handoff cannot run (4.1 steps 1 and 7).
 */
function legacyDecision(
  input: Pick<StartStoreSessionInput, 'requestOrigin' | 'query'>,
): StoreSessionDecision {
  const locale = toKnownLocale(input.query.locale);
  const page = input.query.page === 'signup' ? 'signup' : 'login';
  const next = sanitizeStoreSessionNext(input.query.next) ?? `/${locale}`;
  // `requestOrigin` can be "null" or garbage when the forwarded headers are odd
  const origin = /^https?:\/\//.test(input.requestOrigin) ? input.requestOrigin : getStoreSessionAppOrigin();

  return { location: buildLegacyStorefrontAuthUrl({ page, locale, currentUrl: `${origin}${next}` }) };
}

/**
 * Defense in depth: a `next` that already carries the one-time notice param
 * (`auth_notice`) would bring the notice back after sign-in. Drops only that
 * param; the path and the rest of the query stay as they were. A `next` that
 * was already validated, so it is just a path with a query.
 */
function stripNoticeParam(next: string | null): string | null {
  if (!next || !next.includes(STORE_SESSION_NOTICE_PARAM)) return next;
  const queryAt = next.indexOf('?');
  if (queryAt === -1) return next;
  const params = new URLSearchParams(next.slice(queryAt + 1));
  if (!params.has(STORE_SESSION_NOTICE_PARAM)) return next;
  params.delete(STORE_SESSION_NOTICE_PARAM);
  const query = params.toString();
  return `${next.slice(0, queryAt)}${query ? `?${query}` : ''}`;
}

/**
 * Start Store Session Service (step 1 of the handoff, in the store)
 *
 * Saves a `state` in a cookie of the store and sends the person to the root
 * (`issue`). Returns a decision; the route applies it. Never fails with 400.
 * See spec 4.1.
 */
export async function startStoreSessionService(input: StartStoreSessionInput): Promise<StoreSessionDecision> {
  const { requestHost, query } = input;

  // 1. Not a store host: the link of today
  const store: StoreHost | null = parseStoreHost(requestHost);
  if (!store) {
    console.warn('[store-session] start: not a store host');
    return legacyDecision(input);
  }

  // 2. Invalid query: home of the store in the default locale
  let parsed;
  try {
    parsed = startStoreSessionQuerySchema.validateSync(query, { stripUnknown: true });
  } catch {
    return { location: buildStoreHomeUrl(store.origin, routing.defaultLocale, 'store_session_failed') };
  }
  const { locale, page } = parsed;

  // 3. Way back
  const next = stripNoticeParam(sanitizeStoreSessionNext(parsed.next)) ?? `/${locale}`;

  // 4. Rate limit per IP
  if ((await guardStoreSessionRateService(STORE_SESSION_RATE_SCOPES.start)) === 'limited') {
    return { location: buildStoreHomeUrl(store.origin, locale, 'store_session_unavailable') };
  }

  // 5. Visible store
  let found;
  try {
    found = await findStoreBySubdomainData(store.subdomain);
  } catch {
    console.error('[store-session] start: store lookup failed');
    return { location: buildStoreHomeUrl(store.origin, locale, 'store_session_unavailable') };
  }
  if (!found || !isStorefrontPublic(found)) {
    return { location: buildStoreHomeUrl(store.origin, locale, 'store_session_failed') };
  }

  // 6. The store already has a session: go straight to `next`
  const backToStore = buildStoreRedirect(next, store.origin) ?? buildStoreHomeUrl(store.origin, locale);
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data?.user) return { location: backToStore };
  } catch {
    // Treated as no session
  }

  // 7. No secret: the link of today
  if (!getStoreSessionKeys()) {
    if (!missingSecretLogged) {
      missingSecretLogged = true;
      console.error('[store-session] AUTH_HANDOFF_SECRET missing');
    }
    // The host was validated: use the store's own origin
    // `complete` never runs here, so the "signed out on purpose" mark is cleared now
    return {
      ...legacyDecision({ requestOrigin: store.origin, query: { ...query, locale, page, next } }),
      clearLogoutMark: true,
    };
  }

  // 8. State cookie and on to the root
  const state = generateStoreSessionState();
  const location = buildStoreSessionIssueUrl({
    host: store.host,
    sh: hashStoreSessionState(state),
    next,
    locale,
    page,
    choose: input.logoutMark,
  });

  return { location, setStateCookie: state };
}
