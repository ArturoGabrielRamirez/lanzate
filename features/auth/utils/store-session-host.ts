import {
  DEFAULT_APP_URL,
} from '@/features/auth/constants/routes';
import {
  STORE_HOST_ALLOWED_CHARS_PATTERN,
  STORE_SUBDOMAIN_PATTERN,
} from '@/features/auth/constants/store-session.constants';
import type { StoreHost, StoreSessionHostOptions } from '@/features/auth/types/store-session.types';
import { BASE_DOMAINS, ROOT_DOMAIN } from '@/features/subdomain/constants/domains';


function readAppUrl(appUrl?: string): URL | null {
  try {
    return new URL(appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL);
  } catch {
    return null;
  }
}

/**
 * Parse Store Host
 *
 * Strict rule for "is this the host of a store?" used by the store session
 * handoff (looser than extractSubdomain, which is for routing). Returns the
 * subdomain and the normalized host/origin, or null.
 *
 * - local (the app runs on http://localhost[:port]): only {sub}.localhost:{same port}, http
 * - production: only {sub}.{ROOT_DOMAIN}, no port, https
 * - one subdomain level; not "www" nor a base domain
 *
 * Pure, only reads NEXT_PUBLIC_APP_URL and ROOT_DOMAIN: safe in the browser.
 */
export function parseStoreHost(
  host: string | null | undefined,
  options: StoreSessionHostOptions = {},
): StoreHost | null {
  if (!host) return null;
  const normalized = host.trim().toLowerCase();
  if (!normalized || !STORE_HOST_ALLOWED_CHARS_PATTERN.test(normalized)) return null;

  const app = readAppUrl(options.appUrl);
  if (!app) return null;

  const isLocalApp = app.protocol === 'http:' && app.hostname === 'localhost';
  const baseDomain = isLocalApp
    ? 'localhost'
    : (options.rootDomain ?? ROOT_DOMAIN).split(':')[0].trim().toLowerCase();
  if (!baseDomain) return null;

  // The only allowed port suffix: the app's own port, and only in local
  const expectedPortSuffix = isLocalApp && app.port ? `:${app.port}` : '';
  const suffix = `.${baseDomain}${expectedPortSuffix}`;
  if (!normalized.endsWith(suffix)) return null;

  const subdomain = normalized.slice(0, normalized.length - suffix.length);
  if (!STORE_SUBDOMAIN_PATTERN.test(subdomain)) return null;
  if (subdomain === 'www' || BASE_DOMAINS.includes(subdomain)) return null;

  return {
    subdomain,
    host: normalized,
    origin: `${isLocalApp ? 'http' : 'https'}://${normalized}`,
  };
}

/** Whether the host is exactly the app's own (the root), per NEXT_PUBLIC_APP_URL */
export function isAppHost(host: string | null | undefined, appUrl?: string): boolean {
  if (!host) return false;
  const app = readAppUrl(appUrl);
  if (!app) return false;
  return host.trim().toLowerCase() === app.host.toLowerCase();
}
