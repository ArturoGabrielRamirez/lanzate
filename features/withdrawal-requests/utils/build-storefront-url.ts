import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains'

/**
 * Absolute URL of the store's home on its own host, for the buyer's email. Built
 * from ROOT_DOMAIN, never from request headers; `/s/{subdomain}` works on any host.
 */
export function buildStorefrontUrl(subdomain: string): string {
  const isLocal = ROOT_DOMAIN.startsWith('localhost') || ROOT_DOMAIN.startsWith('127.0.0.1')
  return `${isLocal ? 'http' : 'https'}://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}`
}
