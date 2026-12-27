import { DEFAULT_APP_URL } from '@/features/auth/constants/routes';
import type { AuthRedirect, ResolveAuthRedirectOptions } from '@/features/auth/types/types';
import { ROOT_DOMAIN } from '@/features/subdomain/constants/domains';

const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1'];

/**
 * Resolve Auth Redirect
 *
 * The one rule every step of signing in uses for `?redirect=` (login, signup,
 * Google/Facebook, the email confirmation link, /auth/callback, accept-terms).
 * Accepts:
 * - a path of this site: starts with "/", but not "//" or "/\" (browsers read
 *   both as another site) and without control characters;
 * - the full address of a page on the app's own domain or one of its
 *   subdomains (a store), e.g. https://mystore.lanzate.app/es/s/mystore/checkout.
 *   https only, except http on localhost when the app itself runs on http
 *   (development).
 *
 * Anything else (another site, "lanzate.app.other.com", "javascript:"...)
 * returns null and the caller falls back to its default destination.
 * Pure — no Next.js APIs, safe on the server and in the browser.
 */
export function resolveAuthRedirect(
  raw: string | null | undefined,
  options: ResolveAuthRedirectOptions = {},
): AuthRedirect | null {
  if (!raw || /[\u0000-\u001F\u007F\\]/.test(raw)) return null;

  if (raw.startsWith('/')) {
    return raw.startsWith('//') ? null : { kind: 'path', value: raw };
  }

  if (!/^https?:\/\//i.test(raw)) return null;

  let url: URL;
  let app: URL;
  try {
    url = new URL(raw);
    app = new URL(options.appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;

  const allowedHosts = new Set(
    [app.hostname, (options.rootDomain ?? ROOT_DOMAIN).split(':')[0]]
      .map((host) => host.toLowerCase())
      .filter(Boolean),
  );
  const hostname = url.hostname.toLowerCase();
  const isOwnHost = [...allowedHosts].some((host) => hostname === host || hostname.endsWith(`.${host}`));
  if (!isOwnHost) return null;

  if (url.protocol === 'https:') return { kind: 'url', value: url.toString() };

  // http only in development: the app runs on http://localhost and the
  // target is localhost or one of its subdomains
  const appIsLocal = app.protocol === 'http:' && LOCAL_HOSTNAMES.includes(app.hostname);
  const targetIsLocal = LOCAL_HOSTNAMES.includes(hostname) || hostname.endsWith('.localhost');
  return appIsLocal && targetIsLocal && url.protocol === 'http:' ? { kind: 'url', value: url.toString() } : null;
}

/**
 * The checked `?redirect=` as a plain string (path or full address), to pass
 * along to the next step — or undefined when it isn't safe.
 */
export function safeAuthRedirectValue(
  raw: string | null | undefined,
  options?: ResolveAuthRedirectOptions,
): string | undefined {
  return resolveAuthRedirect(raw, options)?.value;
}

/**
 * Adds one query param to a checked redirect target (path or full address),
 * keeping any query it already has.
 */
export function withQueryParam(target: string, key: string, value: string): string {
  if (/^https?:\/\//i.test(target)) {
    const url = new URL(target);
    url.searchParams.set(key, value);
    return url.toString();
  }
  const separator = target.includes('?') ? '&' : '?';
  return `${target}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}
