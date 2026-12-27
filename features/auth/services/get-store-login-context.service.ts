import type { StoreLoginContextData } from '@/features/auth/types/store-session.types';
import { parseStoreSessionIssueRedirect } from '@/features/auth/utils/parse-store-session-issue-redirect';
import { findStoreBySubdomainData } from '@/features/stores/data/find-store-by-subdomain.data';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';

/**
 * Get Store Login Context
 *
 * The logo and name of the visible store the person comes from, when the login
 * `redirect` is the address of `issue` of that store. Null in every other case.
 * Never throws: without context the login looks as it always did.
 */
export async function getStoreLoginContextService(
  redirect: string | null | undefined,
): Promise<StoreLoginContextData | null> {
  try {
    const storeHost = parseStoreSessionIssueRedirect(redirect);
    if (!storeHost) return null;

    const store = await findStoreBySubdomainData(storeHost.subdomain);
    if (!store || !isStorefrontPublic(store)) return null;

    return { name: store.name, logoUrl: store.logoUrl, logoCrop: store.logoCrop };
  } catch {
    return null;
  }
}
