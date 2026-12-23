/**
 * Foreign Store Redirect Utility
 *
 * On a store host (<store>.lanzate.app), /s/<other> must not serve another store.
 * Pure function used by the Next.js proxy, so it can be tested without it.
 */

import { routing } from '@/i18n/routing';

const STORE_PATH_REGEX = /^(?:\/([a-z]{2}))?\/s\/([^/]*)(?:\/.*)?$/;

/**
 * Returns the root path of the host's own store when the pathname points to
 * another store (`/s/<other>` or `/xx/s/<other>`), or null when it does not.
 *
 * The destination never matches `/s/...`, so the next request falls into the
 * regular subdomain rewrite without loops. An unsupported locale prefix
 * (e.g. `/ab/s/other`) falls back to the default locale.
 *
 * @param pathname - The request pathname
 * @param subdomain - The store subdomain taken from the host
 * @returns The own store root path (`/es`, `/en`) or null
 *
 * @example
 * getForeignStoreRedirectPath('/en/s/other', 'mine') // '/en'
 * getForeignStoreRedirectPath('/s/mine/products', 'mine') // null
 */
export function getForeignStoreRedirectPath(
  pathname: string,
  subdomain: string,
): string | null {
  const match = pathname.match(STORE_PATH_REGEX);
  if (!match) return null;

  const [, rawLocale, rawSegment] = match;

  let segment = rawSegment;
  try {
    segment = decodeURIComponent(rawSegment);
  } catch {
    // Invalid percent-encoding: compare the raw text (counts as another store)
  }

  if (segment.toLowerCase() === subdomain.toLowerCase()) return null;

  const isSupportedLocale =
    rawLocale !== undefined &&
    (routing.locales as readonly string[]).includes(rawLocale);
  const locale = isSupportedLocale ? rawLocale : routing.defaultLocale;

  return `/${locale}`;
}
