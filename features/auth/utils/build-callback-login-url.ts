import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';

/**
 * Build Callback Login URL
 *
 * The login address the OAuth callback sends people to when the flow is
 * cancelled or fails. Writes `info`, `error` and `message` (only the ones
 * present, in that order) and, last, `redirect` so the destination the person
 * asked for is not lost. The value carries no locale prefix (the login form's
 * router adds it back).
 *
 * `safeRedirect` must already be validated by the caller. Pure, no Next.js APIs.
 */
export function buildCallbackLoginUrl(
  origin: string,
  locale: string,
  params: { info?: string; error?: string; message?: string },
  safeRedirect: string | null,
): URL {
  const loginUrl = new URL(`/${locale}/login`, origin);

  if (params.info) loginUrl.searchParams.set('info', params.info);
  if (params.error) loginUrl.searchParams.set('error', params.error);
  if (params.message) loginUrl.searchParams.set('message', params.message);

  // Idempotent re-check so a future caller cannot forward an unchecked value
  const checkedRedirect = safeRedirect ? safeAuthRedirectValue(safeRedirect) : undefined;
  if (checkedRedirect) loginUrl.searchParams.set('redirect', checkedRedirect);

  return loginUrl;
}
