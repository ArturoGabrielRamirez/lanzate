/**
 * Subdomain Constants Export
 *
 * Re-exports all subdomain-related constants from this module.
 */

export {
  BASE_DOMAINS,
  LOCALHOST_HOST,
  LOCALHOST_IP,
  LOCALHOST_SUFFIX,
  ROOT_DOMAIN,
  VERCEL_BRANCH_SEPARATOR,
  VERCEL_DOMAIN_SUFFIX,
  WWW_SUBDOMAIN,
} from '@/features/subdomain/constants/domains';
export { isReservedSubdomain, RESERVED_SUBDOMAINS } from '@/features/subdomain/constants/reserved-subdomains';
