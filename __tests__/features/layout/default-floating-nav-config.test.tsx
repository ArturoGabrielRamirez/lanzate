/**
 * Default floating toolbar (mobile nav outside a store)
 *
 * Inicio · Tiendas · Venta (always highlighted) · Perfil. Perfil is a menu on every route (it no
 * longer swaps the toolbar for profile-only options): Mi perfil, Mi plan and Configuración open the
 * same links as the profile side nav; Mis pedidos goes straight to its page.
 */

import { describe, expect, it } from 'bun:test';

import type { FloatingNavMenuEntry, FloatingNavOption } from '@/features/global/types/floating-nav.types';
import { buildDefaultFloatingNavConfig } from '@/features/layout/constants/floating-nav-default.config';
import type { DefaultFloatingNavLabels } from '@/features/layout/types';
import type { ProfileSubNavLabels } from '@/features/profile/constants/profile-side-nav.constants';

const profileSubNav = new Proxy({}, { get: (_t, key) => String(key) }) as ProfileSubNavLabels;
const labels: DefaultFloatingNavLabels = {
  home: 'home',
  stores: 'stores',
  newSale: 'newSale',
  profile: 'profile',
  myOrders: 'myOrders',
  settings: 'settings',
  profileSubNav,
};

function profileMenu(options: FloatingNavOption[]) {
  const profile = options.find((o) => o.id === 'profile');
  if (!profile || profile.kind !== 'menu') throw new Error('expected the profile menu');
  return profile;
}

function submenu(entries: FloatingNavMenuEntry[], label: string) {
  const entry = entries.find((e) => e.label === label);
  if (!entry || entry.kind !== 'submenu') throw new Error(`expected submenu ${label}`);
  return entry;
}

describe('buildDefaultFloatingNavConfig', () => {
  it('keeps the same options on /dashboard and /profile, with Venta highlighted in the middle', () => {
    for (const path of ['/dashboard', '/profile', '/profile/billing']) {
      const { options } = buildDefaultFloatingNavConfig(path, labels);
      expect(options.map((o) => o.id)).toEqual(['dashboard', 'stores', 'new-sale', 'profile']);
      const newSale = options[2];
      expect(newSale.kind === 'link' && newSale.highlight).toBe(true);
    }
  });

  it('lists the profile sections with the side-nav links in each submenu', () => {
    const { entries } = profileMenu(buildDefaultFloatingNavConfig('/dashboard', labels).options);

    expect(entries.map((e) => [e.kind, e.label])).toEqual([
      ['submenu', 'myProfile'],
      ['submenu', 'myPlan'],
      ['link', 'myOrders'],
      ['submenu', 'settings'],
    ]);
    expect(submenu(entries, 'myProfile').items.map((i) => i.href)).toEqual([
      '/profile', '/profile/account', '/profile/password', '/profile/email', '/profile/danger',
    ]);
    expect(submenu(entries, 'myPlan').items.map((i) => i.label)).toEqual(['myPlan', 'paymentHistory']);
    // Appearance, theme, timezone and language are disabled in the side nav too.
    expect(submenu(entries, 'settings').items.filter((i) => i.disabled)).toHaveLength(4);
  });

  it('marks nothing in the profile menu on /dashboard', () => {
    const { options } = buildDefaultFloatingNavConfig('/dashboard', labels);
    const profile = profileMenu(options);

    expect(options.filter((o) => o.active).map((o) => o.id)).toEqual(['dashboard']);
    expect(profile.entries.some((e) => e.active)).toBe(false);
    expect(submenu(profile.entries, 'myPlan').items.some((i) => i.active)).toBe(false);
    expect(submenu(profile.entries, 'myProfile').items.some((i) => i.active)).toBe(false);
  });

  it('marks the profile option, the section and the link on /profile/billing/my-plan', () => {
    const { options } = buildDefaultFloatingNavConfig('/profile/billing/my-plan', labels);
    const profile = profileMenu(options);

    expect(profile.active).toBe(true);
    expect(profile.entries.filter((e) => e.active).map((e) => e.label)).toEqual(['myPlan']);
    expect(submenu(profile.entries, 'myPlan').items.filter((i) => i.active).map((i) => i.label)).toEqual(['myPlan']);
    expect(submenu(profile.entries, 'myProfile').items.some((i) => i.active)).toBe(false);
  });
});
