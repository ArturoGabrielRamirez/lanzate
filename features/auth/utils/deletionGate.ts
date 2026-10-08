/**
 * Deletion Gate Utility
 *
 * Single source of truth for which routes stay reachable while a user has
 * a pending account deletion (the 30-day cancellable grace period).
 * Used by BOTH proxy.ts (redirect on every request) and the private layout
 * (server-side re-check, since layouts don't re-run on client-side
 * navigation within the same route group) — previously these two call
 * sites each had their own slightly different pathname check
 * (`startsWith` vs `includes`), which could drift. This is the one place
 * that logic lives now.
 *
 * Allowed during pending deletion:
 * - /profile/danger itself (where the countdown/cancel UI lives)
 * - /stores/[subdomain]/orders — so the owner can still fulfill, refund,
 *   or cancel EXISTING orders during the reversible grace period. Nothing
 *   else under the store admin area (settings, employees, branches,
 *   products, new POS sales) is reachable — only winding down existing
 *   orders, not taking on new business.
 */

const ORDERS_ROUTE_REGEX = /^\/stores\/[^/]+\/orders(\/.*)?$/;

export function isAllowedDuringPendingDeletion(pathname: string): boolean {
  if (pathname.startsWith('/profile/danger')) {
    return true;
  }

  return ORDERS_ROUTE_REGEX.test(pathname);
}
