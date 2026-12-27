import { createHash } from 'node:crypto';

import { isAuthSessionMissingError } from '@supabase/supabase-js';

import {
  STORE_SESSION_CODE_TTL_MS,
  STORE_SESSION_OTP_TYPE,
  STORE_SESSION_RATE_SCOPES,
} from '@/features/auth/constants/store-session.constants';
import { burnStoreSessionTokenData } from '@/features/auth/data/burn-store-session-token.data';
import { generateStoreSessionTokenData } from '@/features/auth/data/generate-store-session-token.data';
import { getUserBySupabaseId } from '@/features/auth/data/getUserBySupabaseId.data';
import { issueStoreSessionQuerySchema } from '@/features/auth/schemas/store-session.schema';
import { guardStoreSessionRateService } from '@/features/auth/services/guard-store-session-rate.service';
import type {
  IssueStoreSessionInput,
  StoreSessionDecision,
  StoreSessionNotice,
} from '@/features/auth/types/store-session.types';
import { withQueryParam } from '@/features/auth/utils/resolve-auth-redirect';
import { getStoreSessionKeys, sealStoreSessionCode } from '@/features/auth/utils/store-session-code';
import { isAppHost, parseStoreHost } from '@/features/auth/utils/store-session-host';
import { sanitizeStoreSessionNext } from '@/features/auth/utils/store-session-next';
import {
  buildRootAuthPageUrl,
  buildRootHomeUrl,
  buildStoreCompleteCodeUrl,
  buildStoreCompleteErrorUrl,
  buildStoreSessionContinueUrl,
  buildStoreSessionIssueUrl,
} from '@/features/auth/utils/store-session-urls';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { needsTermsAcceptance } from '@/features/legal/utils/needs-terms-acceptance';
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';
import { routing } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

/**
 * Issue Store Session Service (step 2 of the handoff, in the root)
 *
 * With a session of the root, asks Supabase for a one-use token and returns
 * it sealed (encrypted and signed), tied to the store host and the `state`.
 * Returns a decision; the route applies it. Never fails with 400. See spec 4.2.
 */
export async function issueStoreSessionService(input: IssueStoreSessionInput): Promise<StoreSessionDecision> {
  const { requestHost, query, now } = input;

  // 1. Only runs in the root
  if (!isAppHost(requestHost)) return { location: buildRootHomeUrl(routing.defaultLocale) };

  // 2. Invalid query: home of the root in the default locale
  let parsed;
  try {
    parsed = issueStoreSessionQuerySchema.validateSync(query, { stripUnknown: true });
  } catch {
    return { location: buildRootHomeUrl(routing.defaultLocale) };
  }
  const { locale, page, sh, claimed, choose } = parsed;

  // 3. Host of the store (never redirect to the received host) and way back
  const store = parseStoreHost(parsed.host);
  if (!store) return { location: buildRootHomeUrl(locale) };
  let next = sanitizeStoreSessionNext(parsed.next) ?? `/${locale}`;

  // 4. Visible store
  let found;
  try {
    found = await findStoreBySubdomainData(store.subdomain);
  } catch {
    // Cannot validate the store: do not redirect there
    console.error('[store-session] issue: store lookup failed');
    return { location: buildRootHomeUrl(locale) };
  }
  if (!found || !isStorefrontPublic(found)) return { location: buildRootHomeUrl(locale) };

  const toComplete = (notice: StoreSessionNotice): StoreSessionDecision => ({
    location: buildStoreCompleteErrorUrl(store.origin, notice),
  });

  // 5. No secret
  const keys = getStoreSessionKeys();
  if (!keys) return toComplete('store_session_unavailable');

  // The address of this same step (what login, signup, terms and claim come back to)
  const thisAddress = buildStoreSessionIssueUrl({ host: store.host, sh, next, locale, page, claimed });

  // 6. Session of the root
  const supabase = await createClient();
  let user;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error && !isAuthSessionMissingError(error)) return toComplete('store_session_unavailable');
    user = data?.user ?? null;
  } catch {
    return toComplete('store_session_unavailable');
  }
  if (!user) return { location: buildRootAuthPageUrl({ locale, page, redirect: thisAddress }) };

  // 7. Database user
  let dbUser;
  try {
    dbUser = await getUserBySupabaseId(user.id);
  } catch {
    console.error('[store-session] issue: no db user');
    return toComplete('store_session_failed');
  }
  if (dbUser.isAnonymized) return toComplete('store_session_failed');

  // 7b. Signed out of the store on purpose: ask which account before anything is issued
  // (no token, no rate limit, nothing sealed; the terms come after the person chooses)
  if (choose === '1') {
    return { location: buildStoreSessionContinueUrl({ host: store.host, sh, next, locale, page, claimed }) };
  }

  let publishedTermsVersion: number | undefined;
  try {
    publishedTermsVersion = (await getLegalContentService('TERMS'))?.version;
  } catch {
    // Fail closed: without the published terms we cannot tell if they are accepted
    console.error('[store-session] issue: terms lookup failed');
    return toComplete('store_session_unavailable');
  }
  if (needsTermsAcceptance(dbUser, publishedTermsVersion)) {
    return { location: buildRootAuthPageUrl({ locale, page: 'accept-terms', redirect: thisAddress }) };
  }

  // 8. Rate limit per account
  const userKey = createHash('sha256').update(user.id).digest('hex');
  if ((await guardStoreSessionRateService(STORE_SESSION_RATE_SCOPES.issue, userKey)) === 'limited') {
    return toComplete('store_session_unavailable');
  }

  // 9. No email (e.g. a Facebook account without one)
  if (!user.email) return toComplete('store_session_unavailable');

  // 10. Token of Supabase
  const token = await generateStoreSessionTokenData(user.email);
  if (!token.ok) return toComplete(token.reason === 'rate_limited' ? 'store_session_wait' : 'store_session_unavailable');
  if (token.userId !== user.id) {
    // Not the person of the session: the token must not stay alive
    await burnStoreSessionTokenData(token.hashedToken, STORE_SESSION_OTP_TYPE);
    return toComplete('store_session_unavailable');
  }

  // 11. Orders claimed on the way (read by the claimed-orders banner)
  if (claimed !== undefined) next = withQueryParam(next, 'claimed', String(claimed));

  // 12. Seal and hand over
  const code = sealStoreSessionCode(
    {
      h: store.host,
      sh,
      th: token.hashedToken,
      uid: user.id,
      n: next,
      l: locale,
      iat: now,
      exp: now + STORE_SESSION_CODE_TTL_MS,
    },
    keys,
  );
  return { location: buildStoreCompleteCodeUrl(store.origin, code) };
}
