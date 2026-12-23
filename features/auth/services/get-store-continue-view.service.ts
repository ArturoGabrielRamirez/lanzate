import { isAuthSessionMissingError } from '@supabase/supabase-js';

import { getUserBySupabaseId } from '@/features/auth/data/getUserBySupabaseId.data';
import { issueStoreSessionQuerySchema } from '@/features/auth/schemas/store-session.schema';
import type { StoreContinueViewResult, StoreSessionRawQuery } from '@/features/auth/types/store-session.types';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import { sanitizeStoreSessionNext } from '@/features/auth/utils/store-session-next';
import {
  buildRootAuthPageUrl,
  buildRootHomeUrl,
  buildStoreHomeUrl,
  buildStoreSessionIssueUrl,
  toKnownLocale,
} from '@/features/auth/utils/store-session-urls';
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';
import { createClient } from '@/lib/supabase/server';

/**
 * Get Store Continue View
 *
 * Decides what the "Continue as..." screen does: a redirect or the data to draw.
 * Same filter as `issue` (store host, `next`, visible store). Never throws: any
 * failure ends in the home of the root, never in a 500. The page runs `redirect()`
 * outside of any try, so it is not swallowed. See spec 4.2.
 */
export async function getStoreContinueViewService(
  rawLocale: string,
  rawQuery: StoreSessionRawQuery,
): Promise<StoreContinueViewResult> {
  const homeLocale = toKnownLocale(rawLocale);
  try {
    let parsed;
    try {
      parsed = issueStoreSessionQuerySchema.validateSync({ ...rawQuery, locale: homeLocale }, { stripUnknown: true });
    } catch {
      return { redirect: buildRootHomeUrl(homeLocale) };
    }
    const { locale, page, sh, claimed } = parsed;

    const store = parseStoreHost(parsed.host);
    if (!store) return { redirect: buildRootHomeUrl(locale) };
    const next = sanitizeStoreSessionNext(parsed.next) ?? `/${locale}`;

    const found = await findStoreBySubdomainData(store.subdomain);
    if (!found || !isStorefrontPublic(found)) return { redirect: buildRootHomeUrl(locale) };

    // `issue` without `choose`: where continuing goes, and where a login comes back to
    const issueUrl = buildStoreSessionIssueUrl({ host: store.host, sh, next, locale, page, claimed });

    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error && !isAuthSessionMissingError(error)) return { redirect: issueUrl };
    const user = data?.user ?? null;
    // Without a session `issue` sends to the login
    if (!user) return { redirect: issueUrl };

    const dbUser = await getUserBySupabaseId(user.id);
    if (dbUser.isAnonymized) return { redirect: buildRootHomeUrl(locale) };

    return {
      view: {
        store: { name: found.name, logoUrl: found.logoUrl, logoCrop: found.logoCrop },
        account: { username: dbUser.username, email: user.email ?? null, avatarUrl: dbUser.avatarUrl },
        continueUrl: issueUrl,
        loginUrl: buildRootAuthPageUrl({ locale, page, redirect: issueUrl }),
        backToStoreUrl: buildStoreHomeUrl(store.origin, locale),
        locale,
      },
    };
  } catch {
    console.error('[store-session] continue view failed');
    return { redirect: buildRootHomeUrl(homeLocale) };
  }
}
