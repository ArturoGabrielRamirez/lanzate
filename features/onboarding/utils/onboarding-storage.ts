const STORAGE_PREFIX = 'onboarding-tour-completed';

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}-${userId}`;
}

/**
 * Per-user, localStorage-only completion flag. Resets per browser/device by
 * design (no DB migration for this) — see docs/onboarding tour decision.
 */
export function isOnboardingCompleted(userId: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(storageKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(userId), '1');
  } catch {
    // Ignore storage errors (private mode, quota, etc.) — worst case the
    // auto-start tour reappears next visit, which is harmless.
  }
}
