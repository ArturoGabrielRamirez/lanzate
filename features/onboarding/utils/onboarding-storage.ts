const STORAGE_PREFIX = 'onboarding-tour-completed';

function storageKey(tourId: string, userId: string): string {
  return `${STORAGE_PREFIX}-${tourId}-${userId}`;
}

/**
 * Per-user, per-tour, localStorage-only completion flag. Resets per
 * browser/device by design (no DB migration for this) — see docs/onboarding
 * tour decision. `tourId` namespaces independent tours (e.g. 'dashboard',
 * 'operations') so completing one never affects the other.
 */
export function isOnboardingCompleted(tourId: string, userId: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(storageKey(tourId, userId)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(tourId: string, userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(tourId, userId), '1');
  } catch {
    // Ignore storage errors (private mode, quota, etc.) — worst case the
    // auto-start tour reappears next visit, which is harmless.
  }
}
