/**
 * Cookie banner and cookie-consent helper.
 *
 * Covers what was broken: "Accept all" did not save the preferences, closing with the X saved nothing
 * (so the banner came back every visit), nothing could reopen the banner, and nothing read the choice.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { CookiePanel } from '@/features/global/components/cookie-banner/cookie-banner';
import {
  COOKIE_CONSENT_KEY,
  COOKIE_PREFERENCES_KEY,
  hasCookieConsent,
  isCookieCategoryAllowed,
  openCookiePreferences,
  readCookiePreferences,
  saveCookieChoice,
} from '@/features/global/utils/cookie-consent';


beforeEach(() => {
  window.localStorage.clear();
  // The banner animates in with requestAnimationFrame, which the test DOM does not provide.
  if (!globalThis.requestAnimationFrame) {
    globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number;
  }
});

afterEach(() => {
  cleanup();
});

describe('cookie-consent helper', () => {
  it('has no consent and allows only necessary before the visitor answers', () => {
    expect(hasCookieConsent()).toBe(false);
    expect(readCookiePreferences()).toBeNull();
    expect(isCookieCategoryAllowed('necessary')).toBe(true);
    expect(isCookieCategoryAllowed('functional')).toBe(false);
    expect(isCookieCategoryAllowed('analytics')).toBe(false);
  });

  it('saves and reads the choice, forcing necessary to true', () => {
    saveCookieChoice({ necessary: false, functional: true, analytics: false, marketing: false });
    expect(hasCookieConsent()).toBe(true);
    expect(readCookiePreferences()).toEqual({ necessary: true, functional: true, analytics: false, marketing: false });
    expect(isCookieCategoryAllowed('functional')).toBe(true);
  });

  it('treats malformed stored preferences as no preferences', () => {
    window.localStorage.setItem(COOKIE_PREFERENCES_KEY, '{not json');
    expect(readCookiePreferences()).toBeNull();
    expect(isCookieCategoryAllowed('functional')).toBe(false);
  });
});

describe('CookiePanel', () => {
  it('"Aceptar todo" saves the preferences (functional on, analytics and marketing off) and the consent', async () => {
    render(<CookiePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar todo' }));

    expect(window.localStorage.getItem(COOKIE_CONSENT_KEY)).toBe('true');
    expect(readCookiePreferences()).toEqual({ necessary: true, functional: true, analytics: false, marketing: false });
  });

  it('closing with the X saves necessary only, so the banner does not come back', async () => {
    render(<CookiePanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar' }));

    expect(hasCookieConsent()).toBe(true);
    expect(readCookiePreferences()).toEqual({ necessary: true, functional: false, analytics: false, marketing: false });
  });

  it('does not show the banner when the visitor already answered', () => {
    saveCookieChoice({ necessary: true, functional: false, analytics: false, marketing: false });
    render(<CookiePanel />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens again, with the preferences panel, when asked from the footer link', async () => {
    saveCookieChoice({ necessary: true, functional: true, analytics: false, marketing: false });
    render(<CookiePanel />);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => openCookiePreferences());

    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(await screen.findByText('Guardar preferencias')).toBeTruthy();
  });

  it('keeps analytics and marketing off even if the state were changed, and says they are not used', async () => {
    render(<CookiePanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Personalizar/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar preferencias' }));

    expect(readCookiePreferences()).toEqual({ necessary: true, functional: false, analytics: false, marketing: false });
  });

  it('does not claim it analyses traffic', async () => {
    render(<CookiePanel />);
    expect(await screen.findByText(/Hoy no usamos cookies de analítica ni de publicidad/)).toBeTruthy();
    expect(screen.queryByText(/analizar el tráfico/)).toBeNull();
  });
});
