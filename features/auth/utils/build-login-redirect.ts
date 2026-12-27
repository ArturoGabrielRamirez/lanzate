import { LOGIN_REDIRECT_MAX_LENGTH } from '@/features/auth/constants/routes';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';

/**
 * Build Login Redirect Value
 *
 * The value the proxy puts in `/login?redirect=` when a signed-out visitor asks
 * for a protected page. The path has no locale prefix (the login form's router
 * adds it back). The page's own query travels inside the value so the visitor
 * lands exactly where they were.
 *
 * - Path alone longer than the limit: no redirect (undefined).
 * - Path + query longer than the limit, or not safe: falls back to the path alone.
 * - Path alone not safe: undefined.
 * Pure — no Next.js APIs, safe in the proxy.
 */
export function buildLoginRedirectValue(
  pathnameWithoutLocale: string,
  search: string,
): string | undefined {
  if (pathnameWithoutLocale.length > LOGIN_REDIRECT_MAX_LENGTH) return undefined;

  const withQuery = `${pathnameWithoutLocale}${search}`;
  if (withQuery.length <= LOGIN_REDIRECT_MAX_LENGTH) {
    const safe = safeAuthRedirectValue(withQuery);
    if (safe) return safe;
  }

  return safeAuthRedirectValue(pathnameWithoutLocale);
}
