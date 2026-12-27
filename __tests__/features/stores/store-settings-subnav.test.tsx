/**
 * Settings sub-nav of the store sidebar (settings reorganization, stage 6b)
 *
 * - `getSubNavButtons(…, 'settings', …)`: eight entries in the order G V L C E O Q Z, grouped
 *   (Tienda x3, Ventas x3, Avisos, '' for the danger zone), with their hrefs and shortcuts;
 *   "Cobros" is active on `payments` and on `payments/mp-account`; there is no "Cuenta MP" entry.
 * - `getStoreSectionNavItems` (store-section-nav): the Danger Zone is hidden from whoever is not the
 *   owner and the rest stays.
 * - Coincidence test: the expected letters are written HERE, not read from the code, and compared
 *   with the three hand-written copies (sidebar, bottom bar, help list), in that order.
 * - Mobile toolbar: same order, and it never copies `group`.
 *
 * Labels are a Proxy that answers its own key, so a label tells which `SubNavLabels` field fed it.
 */

import { describe, expect, it } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import { KEYBOARD_SHORTCUTS, storeSettingsShortcuts } from '@/features/global/constants/keyboard-shortcuts';
import { buildStoreFloatingNavConfig } from '@/features/stores/constants/floating-nav-store.config';
import { getSubNavButtons } from '@/features/stores/constants/store-admin-sidebar.constants';
import type { StoreFloatingNavLabels, SubNavLabels } from '@/features/stores/types/sidebar.types';
import { getStoreSectionNavItems } from '@/features/stores/utils/store-section-nav';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const labels = new Proxy({}, { get: (_t, key) => String(key) }) as SubNavLabels;
const storeBase = '/stores/tienda';

/** The letters, in the order of the sidebar. Fixed here on purpose: if a copy drifts, this test says so. */
const EXPECTED_LETTERS = ['G', 'V', 'L', 'C', 'E', 'O', 'Q', 'Z'];
const EXPECTED_LABELS = ['general', 'appearance', 'legal', 'payments', 'shipping', 'pos', 'alerts', 'danger'];

const owner: SidebarAccessContext = { isOwner: true, permissions: null };
function employee(permissions: Partial<StoreEmployeePermissions>): SidebarAccessContext {
  return { isOwner: false, permissions: permissions as StoreEmployeePermissions };
}

function settingsItems(subsegment = 'general', subsubsegment = '') {
  return getSubNavButtons(storeBase, 'settings', subsegment, labels, subsubsegment);
}

describe('getSubNavButtons: settings', () => {
  it('lists eight entries in the order G V L C E O Q Z', () => {
    const items = settingsItems();

    expect(items).toHaveLength(8);
    expect(items.map((i) => i.label)).toEqual(EXPECTED_LABELS);
    expect(items.map((i) => i.shortcut?.[0])).toEqual(EXPECTED_LETTERS);
  });

  it('groups them: Tienda x3, Ventas x3, Avisos, and an empty group for the danger zone', () => {
    const items = settingsItems();

    expect(items.map((i) => i.group)).toEqual([
      'groupStore', 'groupStore', 'groupStore',
      'groupSales', 'groupSales', 'groupSales',
      'groupNotices',
      '',
    ]);
    // Every entry carries a group (undefined would mean "no groups" and draw no heading).
    expect(items.every((i) => i.group !== undefined)).toBe(true);
  });

  it('points each entry at its own settings route', () => {
    const items = settingsItems();

    expect(items.map((i) => i.href)).toEqual([
      `${storeBase}/settings/general`,
      `${storeBase}/settings/appearance`,
      `${storeBase}/settings/legal`,
      `${storeBase}/settings/payments`,
      `${storeBase}/settings/shipping`,
      `${storeBase}/settings/pos`,
      `${storeBase}/settings/alerts`,
      `${storeBase}/settings/danger`,
    ]);
  });

  it('gives every entry a single, unique letter shortcut', () => {
    const letters = settingsItems().map((i) => i.shortcut);

    expect(letters.every((s) => Array.isArray(s) && s.length === 1 && /^[A-Z]$/.test(s[0]))).toBe(true);
    expect(new Set(letters.map((s) => s?.[0])).size).toBe(8);
  });

  it('has no "Cuenta MP" entry, nor a K shortcut', () => {
    const items = settingsItems();

    expect(items.some((i) => i.label === 'mpAccount')).toBe(false);
    expect(items.some((i) => i.href?.endsWith('/mp-account'))).toBe(false);
    expect(items.some((i) => i.shortcut?.includes('K'))).toBe(false);
  });

  it('gives every entry an icon', () => {
    expect(settingsItems().every((i) => Boolean(i.icon))).toBe(true);
  });

  it.each([
    ['general', '', 'general'],
    ['appearance', '', 'appearance'],
    ['legal', '', 'legal'],
    ['payments', '', 'payments'],
    ['shipping', '', 'shipping'],
    ['pos', '', 'pos'],
    ['alerts', '', 'alerts'],
    ['danger', '', 'danger'],
  ])('on /settings/%s marks only "%s" active', (subsegment, subsubsegment, expectedLabel) => {
    const active = settingsItems(subsegment, subsubsegment).filter((i) => i.active);

    expect(active.map((i) => i.label)).toEqual([expectedLabel]);
  });

  it('marks "Cobros" (and only it) active on payments/mp-account', () => {
    const active = settingsItems('payments', 'mp-account').filter((i) => i.active);

    expect(active.map((i) => i.label)).toEqual(['payments']);
  });

  it('marks nothing active on a route that is not a settings section', () => {
    expect(settingsItems('unknown').some((i) => i.active)).toBe(false);
  });
});

describe('getStoreSectionNavItems: settings', () => {
  function items(accessContext: SidebarAccessContext | undefined, subsegment = 'general', subsubsegment = '') {
    return getStoreSectionNavItems({
      storeBase,
      section: 'settings',
      segment: 'settings',
      subsegment,
      subsubsegment,
      labels,
      storeId: PREVIEW_STORE_ID_FOR_TESTS,
      accessContext,
    });
  }

  it('the owner sees the eight entries, Danger Zone included', () => {
    expect(items(owner).map((i) => i.label)).toEqual(EXPECTED_LABELS);
  });

  it('an employee with can_manage_store does not see the Danger Zone and keeps the other seven', () => {
    const result = items(employee({ can_manage_store: true }));

    expect(result.map((i) => i.label)).toEqual(EXPECTED_LABELS.slice(0, 7));
    expect(result.some((i) => i.href?.endsWith('/settings/danger'))).toBe(false);
    // The groups that remain are the three headed ones: no orphan '' separator at the end.
    expect(result.map((i) => i.group)).toEqual([
      'groupStore', 'groupStore', 'groupStore', 'groupSales', 'groupSales', 'groupSales', 'groupNotices',
    ]);
  });

  it('without an access context (initial load) it shows everything', () => {
    expect(items(undefined)).toHaveLength(8);
  });

  it('keeps "Cobros" active on payments/mp-account after the filter', () => {
    const result = items(employee({ can_manage_store: true }), 'payments', 'mp-account');

    expect(result.filter((i) => i.active).map((i) => i.label)).toEqual(['payments']);
  });

  it('keeps the groups when the filter removes the first entry of a group (the heading follows the next one)', () => {
    // The sidebar draws a heading whenever the group changes, so a list that begins a group
    // later still has its group on the new first entry.
    const result = items(employee({ can_manage_store: true }));
    const firstOfSales = result.find((i) => i.group === 'groupSales');

    expect(firstOfSales?.label).toBe('payments');
  });
});

describe('coincidence of the settings shortcuts (list fixed in this test)', () => {
  it('getSubNavButtons has them, in this order', () => {
    expect(settingsItems().map((i) => i.shortcut?.[0])).toEqual(EXPECTED_LETTERS);
  });

  it('storeSettingsShortcuts (bottom bar) has them, in this order', () => {
    const section = storeSettingsShortcuts.find((s) => s.label === 'statusBar.section');

    expect(section?.keys).toEqual(EXPECTED_LETTERS);
  });

  it('the help list entries for the settings tab have them, in this order', () => {
    const letters = KEYBOARD_SHORTCUTS.filter(
      (s) => s.conditionText === 'conditions.tabSettings' && /^[A-Z]$/.test(s.keyCombo),
    ).map((s) => s.keyCombo);

    // Ctrl+S shares the conditionText and is not a letter: it is left out on purpose.
    expect(letters).toEqual(EXPECTED_LETTERS);
  });

  it('the three copies agree with each other', () => {
    const fromSidebar = settingsItems().map((i) => i.shortcut?.[0]);
    const fromBar = storeSettingsShortcuts.find((s) => s.label === 'statusBar.section')?.keys;
    const fromHelp = KEYBOARD_SHORTCUTS.filter(
      (s) => s.conditionText === 'conditions.tabSettings' && /^[A-Z]$/.test(s.keyCombo),
    ).map((s) => s.keyCombo);

    expect(fromBar).toEqual(fromSidebar as string[]);
    expect(fromHelp).toEqual(fromSidebar as string[]);
  });

  it('K is gone from the help list and no entry uses the removed settingsMpAccount text', () => {
    expect(KEYBOARD_SHORTCUTS.some((s) => s.descriptionKey === 'shortcuts.store.settingsMpAccount')).toBe(false);
    expect(
      KEYBOARD_SHORTCUTS.some((s) => s.conditionText === 'conditions.tabSettings' && s.keyCombo === 'K'),
    ).toBe(false);
  });

  it('the help entry of each letter describes the matching section, with a text in es and en', () => {
    const byLetter: Record<string, string> = {
      G: 'settingsGeneral',
      V: 'settingsAppearance',
      L: 'settingsLegal',
      C: 'settingsPayments',
      E: 'settingsShipping',
      O: 'settingsPos',
      Q: 'settingsAlerts',
      Z: 'settingsDanger',
    };
    const entries = KEYBOARD_SHORTCUTS.filter(
      (s) => s.conditionText === 'conditions.tabSettings' && /^[A-Z]$/.test(s.keyCombo),
    );

    for (const entry of entries) {
      expect(entry.descriptionKey).toBe(`shortcuts.store.${byLetter[entry.keyCombo]}`);
      const key = byLetter[entry.keyCombo];
      expect(typeof (es.shortcuts.store as Record<string, unknown>)[key]).toBe('string');
      expect(typeof (en.shortcuts.store as Record<string, unknown>)[key]).toBe('string');
    }
  });

  it('keeps Ctrl+S in the help list for the settings tab', () => {
    expect(
      KEYBOARD_SHORTCUTS.some((s) => s.keyCombo === 'Ctrl+S' && s.conditionText === 'conditions.tabSettings'),
    ).toBe(true);
  });
});

describe('mobile toolbar (floating-nav-store.config) ignores group', () => {
  const toolbarLabels: StoreFloatingNavLabels = {
    myStore: 'myStore',
    products: 'products',
    orders: 'orders',
    history: 'history',
    analytics: 'analytics',
    settings: 'settings',
    newSale: 'newSale',
    subNav: labels,
  };

  function settingsPanel(accessContext: SidebarAccessContext) {
    const { options } = buildStoreFloatingNavConfig({
      storeBase,
      segment: 'settings',
      subsegment: 'general',
      subsubsegment: '',
      labels: toolbarLabels,
      storeId: PREVIEW_STORE_ID_FOR_TESTS,
      accessContext,
    });
    const panel = options.find((o) => o.id === 'store-settings');
    if (!panel || panel.kind !== 'menu') throw new Error('expected the settings menu');
    return panel;
  }

  it('lists the settings entries in the new order (Historial first, then G V L C E O Q Z)', () => {
    const panel = settingsPanel(owner);

    expect(panel.entries.map((e) => e.label)).toEqual(['history', ...EXPECTED_LABELS]);
  });

  it('no entry of the panel carries a group', () => {
    const panel = settingsPanel(owner);

    for (const entry of panel.entries) {
      expect(Object.keys(entry)).not.toContain('group');
      expect((entry as { group?: unknown }).group).toBeUndefined();
    }
  });

  it('an employee with only can_manage_store gets the same order without "danger"', () => {
    const panel = settingsPanel(employee({ can_manage_store: true }));

    // No "Historial" either: that entry needs its own permission (can_view_reports, can_create_orders...).
    expect(panel.entries.map((e) => e.label)).toEqual(EXPECTED_LABELS.slice(0, 7));
  });
});
