/**
 * Cookie consent storage.
 *
 * The cookie banner saves the visitor's choice in localStorage. Everything that reads or writes that
 * choice goes through here, so the keys, the shape and the rules live in one place.
 *
 * - `cookie-consent`     "true" | "false": the visitor already answered, so the banner stays hidden.
 * - `cookie-preferences` JSON of CookiePrefs: what each category is allowed.
 *
 * `analytics` and `marketing` are not used by the app yet. They are kept in the shape (and saved as
 * `false`) so that, the day a script of that kind is added, it can ask `isCookieCategoryAllowed`
 * before loading and the visitor's earlier choice is respected.
 */

import type { CookiePrefs } from '@/features/global/components/cookie-banner/cookie-banner.types';

export const COOKIE_CONSENT_KEY = 'cookie-consent';
export const COOKIE_PREFERENCES_KEY = 'cookie-preferences';

/** Event that asks the banner to open again (used by the "Cookie preferences" link in the footers). */
export const OPEN_COOKIE_PREFERENCES_EVENT = 'lanzate:open-cookie-preferences';

/** Only what the site needs to work. Also what closing the banner without choosing means. */
export const NECESSARY_ONLY_PREFS: CookiePrefs = {
  necessary: true,
  functional: false,
  analytics: false,
  marketing: false,
};

/** Everything the app really uses. Analytics and marketing stay off: nothing uses them yet. */
export const ACCEPT_ALL_PREFS: CookiePrefs = {
  necessary: true,
  functional: true,
  analytics: false,
  marketing: false,
};

function getStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** True when the visitor already answered the banner. */
export function hasCookieConsent(): boolean {
  return getStorage()?.getItem(COOKIE_CONSENT_KEY) != null;
}

/** The saved preferences, or null when there are none (or they cannot be read). `necessary` is always true. */
export function readCookiePreferences(): CookiePrefs | null {
  const raw = getStorage()?.getItem(COOKIE_PREFERENCES_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookiePrefs>;
    return {
      necessary: true,
      functional: parsed.functional === true,
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
    };
  } catch {
    return null;
  }
}

/** Saves the answer: the preferences and the fact that the visitor already chose. */
export function saveCookieChoice(prefs: CookiePrefs): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(COOKIE_PREFERENCES_KEY, JSON.stringify({ ...prefs, necessary: true }));
    storage.setItem(COOKIE_CONSENT_KEY, 'true');
  } catch {
    // Storage full or blocked: the banner will just ask again next time.
  }
}

/**
 * Whether a category may run. Without a saved choice only `necessary` is allowed, so a script that
 * is not essential never starts before the visitor answered.
 */
export function isCookieCategoryAllowed(category: keyof CookiePrefs): boolean {
  if (category === 'necessary') return true;
  return readCookiePreferences()?.[category] === true;
}

/** Asks the banner to open again so the visitor can change the choice. */
export function openCookiePreferences(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OPEN_COOKIE_PREFERENCES_EVENT));
}
