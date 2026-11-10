import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains'

/**
 * Absolute URL of a download page on the store's own host
 * (sales-digital-delivery-plan.md, fase 4): what the buyer gets by email and on
 * the order page instead of the real file link. Same shape as
 * buildStorefrontOrderUrl — built from ROOT_DOMAIN, never from request headers,
 * through `/s/{subdomain}/…`, which works on any host.
 */
export function buildDigitalDownloadUrl(subdomain: string, token: string): string {
  const isLocal = ROOT_DOMAIN.startsWith('localhost') || ROOT_DOMAIN.startsWith('127.0.0.1')
  return `${isLocal ? 'http' : 'https'}://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}/descargas/${encodeURIComponent(token)}`
}
