/**
 * Domain Constants
 *
 * Defines domain-related constants for subdomain routing.
 * Used by the Next.js proxy middleware for subdomain detection.
 */

/**
 * Base domains that should not be treated as subdomains.
 * These are the root domains where the application is hosted.
 */
export const BASE_DOMAINS = [
  'localhost',
  'lanzate.com',
  'lanzate.app',
  'vercel.app',
];

/**
 * Root domain for the application.
 * Defaults to 'lanzate.app' in production.
 */
export const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'lanzate.app';

/** Localhost hostname for dev detection */
export const LOCALHOST_HOST = 'localhost';

/** Loopback IP address for dev detection */
export const LOCALHOST_IP = '127.0.0.1';

/** Localhost subdomain suffix (e.g. mystore.localhost) */
export const LOCALHOST_SUFFIX = '.localhost';

/** Vercel domain suffix for preview/production deployments */
export const VERCEL_DOMAIN_SUFFIX = '.vercel.app';

/** Separator used in Vercel preview URLs between tenant and branch (tenant---branch.vercel.app) */
export const VERCEL_BRANCH_SEPARATOR = '---';

/** www subdomain — excluded from subdomain routing */
export const WWW_SUBDOMAIN = 'www';
