/**
 * Settings reorganization, stage 6b: the E and K keys of StoreKeyboardShortcutsProvider
 *
 * - In Configuración, E goes to settings/shipping ("Envíos y límites"), and so do the other seven
 *   letters to their own section (G V L C O Q Z).
 * - K no longer does anything (it was "Cuenta MP"): nothing is registered for it.
 * - E of the expiry (vencimientos) keeps working in Productos, and in the operations context.
 * - The letters of Configuración do nothing outside it (E in Pedidos goes nowhere).
 *
 * `react-hotkeys-hook` is replaced by a registry of callbacks (same trick as
 * store-keyboard-shortcuts-ctrl-s.test.ts); the router is a spy. Rendered with `render-with-intl`
 * so `usePathname` (the real @/i18n/navigation one) reads the path from the next/navigation context.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes';

// ── Hotkey registry mock ─────────────────────────────────────────────────────
const registry: Record<string, ((e: { preventDefault: () => void }) => void)[]> = {};
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    if (!registry[keys]) registry[keys] = [];
    registry[keys].push(callback);
  },
}));

// ── Router spy (the bprogress wrapper is what the provider pushes through) ──
const push = mock((href: string) => {
  void href;
});
mock.module('@bprogress/next/app', () => ({
  useRouter: () => ({ push }),
}));

const BASE = '/stores/mystore';

async function mountAt(pathname: string) {
  const { StoreKeyboardShortcutsProvider } = await import('@/features/stores/components/store-keyboard-shortcuts-provider');
  render(<StoreKeyboardShortcutsProvider subdomain="mystore" />, { pathname });
}

/** Presses the key: every callback registered for it runs (each one guards itself by section). */
function press(key: string) {
  push.mockClear();
  registry[key]?.forEach((cb) => cb({ preventDefault: () => {} }));
}

/** The distinct paths pushed (a re-render registers the callbacks again, so the same push can repeat). */
function pushedPaths() {
  return [...new Set(push.mock.calls.map((c) => c[0]))];
}

beforeEach(() => {
  for (const key in registry) delete registry[key];
  push.mockClear();
});
afterEach(cleanup);

describe('StoreKeyboardShortcutsProvider: settings letters', () => {
  it('E in Configuración goes to settings/shipping', async () => {
    await mountAt(`/es${BASE}/settings/general`);
    press('e');

    expect(pushedPaths()).toEqual([`${BASE}/settings/shipping`]);
  });

  it('E on the shipping screen itself still points at settings/shipping (and not at the expiry)', async () => {
    await mountAt(`/es${BASE}/settings/shipping`);
    press('e');

    expect(pushedPaths()).toEqual([`${BASE}/settings/${STORE_SETTINGS_SECTIONS.SHIPPING}`]);
  });

  it.each([
    ['g', STORE_SETTINGS_SECTIONS.GENERAL],
    ['v', STORE_SETTINGS_SECTIONS.APPEARANCE],
    ['l', STORE_SETTINGS_SECTIONS.LEGAL],
    ['c', STORE_SETTINGS_SECTIONS.PAYMENTS],
    ['o', STORE_SETTINGS_SECTIONS.POS],
    ['q', STORE_SETTINGS_SECTIONS.ALERTS],
    ['z', STORE_SETTINGS_SECTIONS.DANGER],
  ])('%s in Configuración goes to its section (%s)', async (key, section) => {
    await mountAt(`/es${BASE}/settings/payments`);
    press(key);

    expect(pushedPaths()).toEqual([`${BASE}/settings/${section}`]);
  });

  it('K does nothing in Configuración (the only K left is the profile one, guarded off inside a store)', async () => {
    await mountAt(`/es${BASE}/settings/general`);
    press('k');

    expect(push).not.toHaveBeenCalled();
  });

  it('never routes to mp-account from a letter', async () => {
    await mountAt(`/es${BASE}/settings/general`);
    for (const key of Object.keys(registry)) press(key);

    expect(push.mock.calls.some((c) => String(c[0]).includes('mp-account'))).toBe(false);
  });
});

describe('StoreKeyboardShortcutsProvider: the E of the expiry is untouched', () => {
  it('E in Productos goes to products/expiry', async () => {
    await mountAt(`/es${BASE}/products`);
    press('e');

    expect(pushedPaths()).toEqual([`${BASE}/products/expiry`]);
  });

  it('E in the operations context goes to products/expiry (not to shipping)', async () => {
    await mountAt(`/es${BASE}/operations/branches`);
    press('e');

    expect(pushedPaths()).toEqual([`${BASE}/products/expiry`]);
  });

  it('E at the store root (employee home) goes to products/expiry', async () => {
    await mountAt(`/es${BASE}`);
    press('e');

    expect(pushedPaths()).toEqual([`${BASE}/products/expiry`]);
  });

  it('E in Pedidos goes nowhere', async () => {
    await mountAt(`/es${BASE}/orders`);
    press('e');

    expect(push).not.toHaveBeenCalled();
  });

  it('the settings letters do nothing outside Configuración (C and O in Pedidos)', async () => {
    await mountAt(`/es${BASE}/orders`);
    press('c');
    expect(push).not.toHaveBeenCalled();
    press('o');
    expect(push).not.toHaveBeenCalled();
  });
});
