import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains'

/**
 * Absolute URL of an order's tracking page on the store's own host — where
 * Mercado Pago sends the buyer back (block 2). Built from ROOT_DOMAIN, never
 * from request headers. `/s/{subdomain}/…` works on any host (the proxy skips
 * rewriting it), the same path the checkout already navigates to.
 */
export function buildStorefrontOrderUrl(subdomain: string, orderId: string, query?: Record<string, string>): string {
  const isLocal = ROOT_DOMAIN.startsWith('localhost') || ROOT_DOMAIN.startsWith('127.0.0.1')
  const url = new URL(`${isLocal ? 'http' : 'https'}://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}/orders/${orderId}`)
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value)
  return url.toString()
}
