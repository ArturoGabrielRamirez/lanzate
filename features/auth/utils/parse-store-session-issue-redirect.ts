import { STORE_SESSION_ISSUE_ROUTE } from '@/features/auth/constants/store-session.constants';
import { issueStoreSessionQuerySchema } from '@/features/auth/schemas/store-session.schema';
import type { StoreHost, StoreSessionHostOptions } from '@/features/auth/types/store-session.types';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import { getStoreSessionAppOrigin } from '@/features/auth/utils/store-session-urls';

/**
 * Parse Store Session Issue Redirect
 *
 * Given the `redirect` of the login (already through safeAuthRedirectValue),
 * returns the store it comes from when it is exactly the address of `issue` on
 * the root with a valid query; null for anything else (a path, another page,
 * a broken query, a host that is not a store). Pure: safe anywhere.
 */
export function parseStoreSessionIssueRedirect(
  redirect: string | null | undefined,
  options: StoreSessionHostOptions = {},
): StoreHost | null {
  if (!redirect) return null;

  let url: URL;
  let appOrigin: string;
  try {
    url = new URL(redirect);
    appOrigin = options.appUrl ? new URL(options.appUrl).origin : getStoreSessionAppOrigin();
  } catch {
    return null;
  }

  if (url.origin !== appOrigin) return null;
  if (url.pathname !== STORE_SESSION_ISSUE_ROUTE) return null;

  try {
    const query = issueStoreSessionQuerySchema.validateSync(Object.fromEntries(url.searchParams), {
      stripUnknown: true,
    });
    return parseStoreHost(query.host, options);
  } catch {
    return null;
  }
}
