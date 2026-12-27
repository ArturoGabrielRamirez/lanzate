/**
 * Settings reorganization, stage 6b: labels and messages
 *
 * - The three hand-written label objects (StoreSideNav, the floating-nav registrar and the unused
 *   StoreAdminSidebar) cover every key of `SubNavLabels` and read `store.sidebar.<same key>`.
 *   The objects live inside client components, so they are read from the source text.
 * - es/en parity of `store.sidebar.*`, `store.storePageHeader.*` and `shortcuts.store.*`.
 * - The removed keys (`mpAccount`, `settingsMpAccount`) no longer exist.
 * - The section names agree across the four families (sidebar, breadcrumb title, shortcuts help,
 *   screen title) and no "Caja / POS" is left where the screen is named.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'bun:test';

import { getSettingsSubsectionConfig } from '@/features/stores/constants/store-page-header.constants';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: Tree | string };

function get(tree: unknown, route: string): unknown {
  return route.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree);
}

/** Leaf paths of a subtree, relative to it (arrays and non-objects are leaves). */
function leafPaths(tree: unknown, prefix = ''): string[] {
  if (!tree || typeof tree !== 'object' || Array.isArray(tree)) return [prefix];
  return Object.entries(tree).flatMap(([k, v]) => leafPaths(v, prefix ? `${prefix}.${k}` : k));
}

function read(relative: string): string {
  return readFileSync(path.join(process.cwd(), relative), 'utf8');
}

/** `SubNavLabels` keys from the interface itself: [required, optional]. */
function subNavLabelKeys(): { required: string[]; optional: string[] } {
  const source = read('features/stores/types/sidebar.types.ts');
  const body = /export interface SubNavLabels \{([\s\S]*?)\n\}/.exec(source)?.[1] ?? '';
  const required: string[] = [];
  const optional: string[] = [];
  for (const match of body.matchAll(/^ {2}(\w+)(\?)?: string/gm)) {
    (match[2] ? optional : required).push(match[1]);
  }
  return { required, optional };
}

/** The `key: t("arg")` pairs of the object literal that starts at `marker`. */
function labelObject(relative: string, marker: string): Array<[string, string]> {
  const source = read(relative);
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`${marker} not found in ${relative}`);
  const body = source.slice(start, source.indexOf('}', start));
  return [...body.matchAll(/(\w+):\s*t\("(\w+)"\)/g)].map((m) => [m[1], m[2]]);
}

const LABEL_OBJECTS: Array<[string, string, string]> = [
  ['StoreSideNav', 'features/stores/components/store-side-nav.tsx', 'const subNavLabels = {'],
  ['StoreFloatingNavRegistrar', 'features/stores/components/store-floating-nav-registrar.tsx', 'subNav: {'],
  ['StoreAdminSidebar (unused)', 'features/stores/components/store-admin-sidebar.tsx', 'const subNavLabels = {'],
];

describe('SubNavLabels', () => {
  it('has the new keys and no mpAccount', () => {
    const { required, optional } = subNavLabelKeys();
    const all = [...required, ...optional];

    for (const key of ['shipping', 'groupStore', 'groupSales', 'groupNotices']) expect(required).toContain(key);
    expect(all).not.toContain('mpAccount');
  });
});

describe.each(LABEL_OBJECTS)('label object of %s', (_name, file, marker) => {
  const pairs = labelObject(file, marker);
  const keys = pairs.map(([k]) => k);

  it('covers every required key of SubNavLabels', () => {
    const { required } = subNavLabelKeys();

    expect(required.filter((k) => !keys.includes(k))).toEqual([]);
  });

  it('has no key that SubNavLabels does not declare (mpAccount in particular)', () => {
    const { required, optional } = subNavLabelKeys();

    expect(keys.filter((k) => ![...required, ...optional].includes(k))).toEqual([]);
    expect(keys).not.toContain('mpAccount');
  });

  it('reads each label from the message with the same name', () => {
    expect(pairs.filter(([key, arg]) => key !== arg)).toEqual([]);
  });

  it.each([
    ['es', es],
    ['en', en],
  ] as const)('every key it reads exists in store.sidebar (%s)', (_lang, messages) => {
    const missing = keys.filter((k) => typeof get(messages, `store.sidebar.${k}`) !== 'string');

    expect(missing).toEqual([]);
  });
});

describe('the two objects that serve the app cover the optional labels too', () => {
  it.each(LABEL_OBJECTS.slice(0, 2))('%s', (_name, file, marker) => {
    const keys = labelObject(file, marker).map(([k]) => k);
    const { required, optional } = subNavLabelKeys();

    expect([...required, ...optional].filter((k) => !keys.includes(k))).toEqual([]);
  });
});

describe('es/en parity', () => {
  it.each(['store.sidebar', 'store.storePageHeader', 'shortcuts.store'])('%s has the same keys in es and en', (route) => {
    const inEs = leafPaths(get(es, route)).sort();
    const inEn = leafPaths(get(en, route)).sort();

    expect(inEn).toEqual(inEs);
  });

  it.each([
    ['es', es],
    ['en', en],
  ] as const)('the new keys of the stage are non-empty strings (%s)', (_lang, messages) => {
    const routes = [
      'store.sidebar.shipping',
      'store.sidebar.groupStore',
      'store.sidebar.groupSales',
      'store.sidebar.groupNotices',
      'store.storePageHeader.settingsShipping',
      'store.storePageHeader.settingsLegal',
      'shortcuts.store.settingsShipping',
    ];
    for (const route of routes) {
      const value = get(messages, route);
      expect(typeof value).toBe('string');
      expect((value as string).trim().length).toBeGreaterThan(0);
    }
  });

  it('the English labels are real translations where the words differ', () => {
    expect(get(en, 'store.sidebar.shipping')).toBe('Shipping and limits');
    expect(get(en, 'store.sidebar.groupStore')).toBe('Store');
    expect(get(en, 'store.sidebar.groupSales')).toBe('Sales');
    expect(get(en, 'store.sidebar.groupNotices')).toBe('Notices');
    expect(get(es, 'store.sidebar.groupStore')).toBe('Tienda');
    expect(get(es, 'store.sidebar.groupSales')).toBe('Ventas');
    expect(get(es, 'store.sidebar.groupNotices')).toBe('Avisos');
  });
});

describe('removed keys', () => {
  it.each([
    ['es', es],
    ['en', en],
  ] as const)('mpAccount / settingsMpAccount are gone (%s)', (_lang, messages) => {
    expect(get(messages, 'store.sidebar.mpAccount')).toBeUndefined();
    expect(get(messages, 'store.storePageHeader.settingsMpAccount')).toBeUndefined();
    expect(get(messages, 'shortcuts.store.settingsMpAccount')).toBeUndefined();
  });

  it('nothing in the settings sidebar/shortcut/page-header sources still names them', () => {
    const files = [
      'features/stores/constants/store-admin-sidebar.constants.tsx',
      'features/stores/constants/store-page-header.constants.ts',
      'features/stores/components/store-side-nav.tsx',
      'features/stores/components/store-floating-nav-registrar.tsx',
      'features/stores/components/store-admin-sidebar.tsx',
      'features/stores/components/store-keyboard-shortcuts-provider.tsx',
      'features/global/constants/keyboard-shortcuts.ts',
    ];
    for (const file of files) expect(read(file)).not.toMatch(/settingsMpAccount|mpAccount\b/);
  });
});

describe('section names agree across the four families', () => {
  const t = (messages: unknown) => (key: string) => String(get(messages, `store.storePageHeader.${key}`));

  // [section, key in store.sidebar, key in shortcuts.store]
  const sections: Array<[string, string, string]> = [
    ['payments', 'payments', 'settingsPayments'],
    ['shipping', 'shipping', 'settingsShipping'],
    ['pos', 'pos', 'settingsPos'],
    ['alerts', 'alerts', 'settingsAlerts'],
    ['appearance', 'appearance', 'settingsAppearance'],
    ['legal', 'legal', 'settingsLegal'],
    ['danger', 'danger', 'settingsDanger'],
  ];

  describe.each([
    ['es', es],
    ['en', en],
  ] as const)('%s', (_lang, messages) => {
    const config = getSettingsSubsectionConfig(t(messages));

    it.each(sections)('%s: breadcrumb title and label equal the sidebar name', (section, sidebarKey) => {
      const sidebar = String(get(messages, `store.sidebar.${sidebarKey}`));

      expect(config[section]?.title).toBe(sidebar);
      expect(config[section]?.label).toBe(sidebar);
    });

    it.each(sections)('%s: the shortcut help says the same as the sidebar (ignoring case)', (_section, sidebarKey, shortcutKey) => {
      const sidebar = String(get(messages, `store.sidebar.${sidebarKey}`));
      const help = String(get(messages, `shortcuts.store.${shortcutKey}`));

      expect(help.toLowerCase()).toBe(sidebar.toLowerCase());
    });

    it('has an entry for shipping and legal in the page header (they were missing)', () => {
      expect(config.shipping).toBeDefined();
      expect(config.legal).toBeDefined();
    });
  });

  it('the shipping screen title (store.settings.shipping.title) is the sidebar name', () => {
    expect(get(es, 'store.settings.shipping.title')).toBe(String(get(es, 'store.sidebar.shipping')));
    expect(get(en, 'store.settings.shipping.title')).toBe(String(get(en, 'store.sidebar.shipping')));
  });

  it('the payments screen title (store.settings.payments.title) is "Cobros" / "Payments"', () => {
    expect(get(es, 'store.settings.payments.title')).toBe('Cobros');
    expect(get(en, 'store.settings.payments.title')).toBe('Payments');
  });
});

describe('no "Caja / POS" where the screen is named', () => {
  const routes = [
    'store.sidebar.pos',
    'store.storePageHeader.settingsPos',
    'store.settings.pos.title',
    'store.cashRegisters.list.mode.configuredIn',
  ];

  it.each(routes)('%s (es and en)', (route) => {
    for (const messages of [es, en]) {
      const value = String(get(messages, route));
      expect(value).not.toMatch(/Caja\s*\/\s*POS/i);
      expect(value).not.toMatch(/POS\s*\/\s*(Register|Cashier)/i);
    }
  });

  it('says "Punto de venta" / "Point of sale" in each of them', () => {
    for (const route of routes) {
      expect(String(get(es, route))).toContain('Punto de venta');
      expect(String(get(en, route))).toContain('Point of sale');
    }
  });

  it('the cash-registers hint points at Configuración › Punto de venta', () => {
    expect(get(es, 'store.cashRegisters.list.mode.configuredIn')).toBe(
      'Se cambia en Configuración › Punto de venta y vale para todas las sucursales.',
    );
    expect(get(en, 'store.cashRegisters.list.mode.configuredIn')).toBe(
      'Change it in Settings › Point of sale. It applies to every branch.',
    );
  });

  it('leaves the analytics channel name alone (it is the sales channel, not the screen)', () => {
    expect(get(es, 'store.analytics.channels.POS')).toBe('Caja / POS');
  });
});
