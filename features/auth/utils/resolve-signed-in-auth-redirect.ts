import { resolveAuthRedirect } from '@/features/auth/utils/resolve-auth-redirect';
import { getPathnameWithoutLocale, isAuthRoute } from '@/features/auth/utils/routeGuards';

export type SignedInAuthRedirect =
  | { kind: 'path'; pathname: string; search: string; hash: string } // pathname without locale
  | { kind: 'url'; value: string };

/** True when the pathname (raw or decoded, any case) is /login or /signup, with or without locale. */
function pointsToAuthRoute(pathname: string): boolean {
  const candidates = [pathname.toLowerCase()];
  try {
    candidates.push(decodeURIComponent(pathname).toLowerCase());
  } catch {
    // undecodable: only the raw form is checked
  }
  return candidates.some((candidate) => isAuthRoute(getPathnameWithoutLocale(candidate)));
}

/**
 * Resolve Signed-In Auth Redirect
 *
 * Where the proxy sends a signed-in visitor who opened /login or /signup with
 * `?redirect=`. Uses the shared redirect rule and drops targets that are
 * themselves an auth route (would loop). Returns null when the proxy should
 * fall back to /dashboard. Pure, no Next.js APIs.
 */
export function resolveSignedInAuthRedirect(raw: string | null | undefined): SignedInAuthRedirect | null {
  const resolved = resolveAuthRedirect(raw);
  if (!resolved) return null;

  let parsed: URL;
  try {
    parsed = new URL(resolved.value, 'http://placeholder.invalid');
  } catch {
    return null;
  }

  if (pointsToAuthRoute(parsed.pathname)) return null;

  if (resolved.kind === 'url') return { kind: 'url', value: resolved.value };
  return { kind: 'path', pathname: parsed.pathname, search: parsed.search, hash: parsed.hash };
}
