import { headers } from 'next/headers'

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
  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? 'localhost:3000'
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.split(':')[0].endsWith('.localhost')
  const protocol = requestHeaders.get('x-forwarded-proto')?.split(',')[0].trim() ?? (isLocal ? 'http' : 'https')
  return `${protocol}://${host}`
}

/**
 * The app's login page for this request, back to a store path
 * (e.g. /s/shop/my-orders) — for store pages that need a signed-in buyer.
 */
export async function getStorefrontLoginUrlForRequest(locale: string, returnPath: string): Promise<string> {
  const origin = await getRequestOrigin()
  return buildStorefrontAuthUrl({ page: 'login', locale, currentUrl: `${origin}/${locale}${returnPath}` })
}
