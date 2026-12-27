const STORAGE_PREFIX = 'onboarding-tour-completed';

/** Same-tab notification: the native `storage` event only fires in the OTHER tabs. */
const CHANGE_EVENT = 'onboarding-completed-change';

/** In-memory fallback for when localStorage is unavailable (blocked cookies): lasts until reload. */
const memoryDismissed = new Set<string>();

function storageKey(tourId: string, userId: string): string {
  return `${STORAGE_PREFIX}-${tourId}-${userId}`;
}

function notifyChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Per-user, per-tour, localStorage-only completion flag. Resets per
 * browser/device by design (no DB migration for this) — see docs/onboarding
 * tour decision. `tourId` namespaces independent tours (e.g. 'dashboard',
 * 'operations') so completing one never affects the other.
 */
export function isOnboardingCompleted(tourId: string, userId: string): boolean {
  if (typeof window === 'undefined') return true;
  const key = storageKey(tourId, userId);
  if (memoryDismissed.has(key)) return true;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(tourId: string, userId: string): void {
  if (typeof window === 'undefined') return;
  const key = storageKey(tourId, userId);
  // Always remember it in memory too: if localStorage throws, the guide still closes this session.
  memoryDismissed.add(key);
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Ignore storage errors (private mode, quota, etc.) — worst case the
    // auto-start tour reappears next visit, which is harmless.
  }
  notifyChange();
}

/** Removes the completion flag so the tour / guide can be shown again. */
export function clearOnboardingCompleted(tourId: string, userId: string): void {
  if (typeof window === 'undefined') return;
  const key = storageKey(tourId, userId);
  memoryDismissed.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Same as markOnboardingCompleted: nothing to do if storage is unavailable.
  }
  notifyChange();
}

/**
 * Subscribes to changes of any completion flag: this tab (own event, fired by
 * mark / clear) and the other tabs (native `storage` event). Shaped for
 * `useSyncExternalStore`: returns the unsubscribe function.
 */
export function subscribeOnboardingCompleted(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
