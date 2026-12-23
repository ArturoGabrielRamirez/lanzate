import { STORE_SESSION_NEXT_MAX_LENGTH, STORE_SESSION_NEXT_PROBE_ORIGIN } from '@/features/auth/constants/store-session.constants';
import { resolveAuthRedirect } from '@/features/auth/utils/resolve-auth-redirect';

/**
 * Sanitize Store Session Next
 *
 * The path to go back to in the store after the handoff: only a path of the
 * site (resolveAuthRedirect `kind: 'path'`), up to 1024 characters. Anything
 * else returns null. No open redirects. The path is also resolved (dots and
 * encoded dots included) and rejected if it ends up starting with `//`
 * (e.g. `/..//evil.com`).
 */
export function sanitizeStoreSessionNext(raw: string | null | undefined): string | null {
  if (!raw || raw.length > STORE_SESSION_NEXT_MAX_LENGTH) return null;
  const resolved = resolveAuthRedirect(raw);
  if (resolved?.kind !== 'path') return null;
  try {
    const probe = new URL(resolved.value, STORE_SESSION_NEXT_PROBE_ORIGIN);
    if (probe.origin !== STORE_SESSION_NEXT_PROBE_ORIGIN || probe.pathname.startsWith('//')) return null;
  } catch {
    return null;
  }
  return resolved.value;
}

/**
 * Build Store Redirect
 *
 * `next` resolved against the store origin, only if the result still lives on
 * that origin and its path does not start with `//` (extra defense against
 * odd paths such as /%2F%2F... or /..//evil.com). Returns null otherwise.
 */
export function buildStoreRedirect(next: string, origin: string): string | null {
  try {
    const base = new URL(origin);
    const url = new URL(next, base);
    if (url.origin !== base.origin || url.pathname.startsWith('//')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
