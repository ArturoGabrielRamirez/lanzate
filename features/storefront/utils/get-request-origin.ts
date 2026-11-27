import { headers } from 'next/headers'

import { getOriginFromHeaders } from '@/features/storefront/utils/get-origin-from-headers'
import { buildStorefrontAuthUrl } from '@/features/storefront/utils/storefront-auth-url'

/**
 * Get Request Origin
 *
 * "https://mystore.lanzate.app" — the origin the buyer is actually browsing,
 * read from the request (root domain, a store subdomain, or localhost in
 * development). Server only. Used to build links from a store page to the
 * app's own pages and back (storefront-auth-url.ts); never trusted as a
 * redirect target by itself — the login side checks it again
 * (resolveAuthRedirect).
 */
export async function getRequestOrigin(): Promise<string> {
  return getOriginFromHeaders(await headers())
}

/**
 * The app's login page for this request, back to a store path
 * (e.g. /s/shop/my-orders) — for store pages that need a signed-in buyer.
 */
export async function getStorefrontLoginUrlForRequest(locale: string, returnPath: string): Promise<string> {
  const origin = await getRequestOrigin()
  return buildStorefrontAuthUrl({ page: 'login', locale, currentUrl: `${origin}/${locale}${returnPath}` })
}
