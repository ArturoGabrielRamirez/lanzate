/**
 * Store floating toolbar (mobile nav) and the shared section links
 *
 * Inside a store the toolbar lists the sections the person can see (same rules as the desktop tabs),
 * with Venta (the POS) highlighted in the middle, and Historial inside the Configuración panel. A section with two or more side-nav links opens
 * them in a panel; one with fewer goes straight to its page. The panel links come from the same
 * getStoreSectionNavItems the desktop side nav uses, so both filter the same way ("Cajas" and
 * "Balance" behind the release flag, Danger Zone owner-only, employee "Mi tienda" at the store root).
 */

import { describe, expect, it } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import type { FloatingNavOption } from '@/features/global/types/floating-nav.types';
import { buildStoreFloatingNavConfig } from '@/features/stores/constants/floating-nav-store.config';
import type { StoreFloatingNavLabels, SubNavLabels } from '@/features/stores/types/sidebar.types';
import { getStoreSectionNavItems } from '@/features/stores/utils/store-section-nav';

const subNav = new Proxy({}, { get: (_t, key) => String(key) }) as SubNavLabels;
const labels: StoreFloatingNavLabels = {
  myStore: 'myStore',
  products: 'products',
  orders: 'orders',
  history: 'history',
  analytics: 'analytics',
  settings: 'settings',
  newSale: 'newSale',
  subNav,
};
const storeBase = '/stores/tienda';
const owner: SidebarAccessContext = { isOwner: true, permissions: null };

function employee(permissions: Partial<StoreEmployeePermissions>): SidebarAccessContext {
  return { isOwner: false, permissions: permissions as StoreEmployeePermissions };
}

function build(path: string, accessContext: SidebarAccessContext, storeId = PREVIEW_STORE_ID_FOR_TESTS) {
  const [segment = '', subsegment = '', subsubsegment = ''] = path.replace(/^\//, '').split('/');
  return buildStoreFloatingNavConfig({ storeBase, segment, subsegment, subsubsegment, labels, storeId, accessContext });
}

function option(options: FloatingNavOption[], id: string) {
  const found = options.find((o) => o.id === id);
  if (!found) throw new Error(`no option ${id}`);
  return found;
}

function menuLabels(o: FloatingNavOption) {
  if (o.kind !== 'menu') throw new Error(`${o.id} is not a menu`);
  return o.entries.map((e) => e.label);
}

describe('buildStoreFloatingNavConfig', () => {
  it('lists every section for the owner with Venta highlighted in the middle', () => {
    const { options } = build('/operations', owner);

    expect(options.map((o) => o.id)).toEqual([
      'store-operations',
      'store-products',
      'store-orders',
      'new-sale',
      'store-analytics',
      'store-settings',
    ]);
    const newSale = option(options, 'new-sale');
    expect(newSale.kind === 'link' && newSale.highlight).toBe(true);
    expect(newSale.kind === 'link' && newSale.href).toBe('/new-sale');
  });

  it('gives "Mi tienda", "Productos", "Analíticas" and "Configuración" panels, and links for the rest', () => {
    const { options } = build('/operations', owner);

    expect(menuLabels(option(options, 'store-operations'))).toEqual([
      'myStore', 'branches', 'employees', 'cashRegisters', 'cashShifts', 'suppliers', 'supplierOrders',
    ]);
    expect(menuLabels(option(options, 'store-products'))).toEqual([
      'products', 'expiry', 'expiryReports', 'promotions', 'categories',
    ]);
    expect(menuLabels(option(options, 'store-analytics'))).toEqual(['analytics', 'balance']);
    expect(menuLabels(option(options, 'store-settings'))).toContain('danger');
    expect(option(options, 'store-orders').kind).toBe('link');
    const orders = option(options, 'store-orders');
    expect(orders.kind === 'link' && orders.href).toBe(`${storeBase}/orders`);
  });

  it('puts "Historial" first in the "Configuración" panel instead of as an option of its own', () => {
    const { options } = build('/history', owner);

    expect(options.some((o) => o.id === 'store-history')).toBe(false);
    const settings = option(options, 'store-settings');
    expect(menuLabels(settings)[0]).toBe('history');
    if (settings.kind !== 'menu') throw new Error('expected a menu');
    const history = settings.entries[0];
    expect(history.kind === 'link' && history.href).toBe(`${storeBase}/history`);
    // On /history, "Configuración" and its "Historial" link are the active ones.
    expect(options.filter((o) => o.active).map((o) => o.id)).toEqual(['store-settings']);
    expect(settings.entries.filter((e) => e.active).map((e) => e.label)).toEqual(['history']);
  });

  it('turns "Analíticas" into a direct link when the balance is behind the release flag', () => {
    const { options } = build('/operations', owner, 'store-outside-preview');
    const analytics = option(options, 'store-analytics');

    expect(analytics.kind).toBe('link');
    expect(analytics.kind === 'link' && analytics.href).toBe(`${storeBase}/analytics`);
    expect(menuLabels(option(options, 'store-operations'))).not.toContain('cashRegisters');
  });

  it('shows an employee only what their permissions allow, with "Mi tienda" at the store root', () => {
    const { options } = build('', employee({ can_create_orders: true }));

    // No "Configuración" to hold it, so "Historial" stays an option of its own.
    expect(options.map((o) => o.id)).toEqual(['store-operations', 'store-orders', 'new-sale', 'store-history']);
    // "Mi tienda" keeps its own entry, Proveedores and Órds. proveedor: two or more links, still a panel.
    const myStore = option(options, 'store-operations');
    expect(menuLabels(myStore)).toEqual(['myStore', 'suppliers', 'supplierOrders']);
    if (myStore.kind !== 'menu') throw new Error('expected a menu');
    const home = myStore.entries[0];
    expect(home.kind === 'link' && home.href).toBe(storeBase);
    expect(home.active).toBe(true);
    expect(myStore.active).toBe(true);
  });

  it('never links an employee to the Danger Zone', () => {
    const { options } = build('/settings/general', employee({ can_manage_store: true }));

    expect(menuLabels(option(options, 'store-settings'))).not.toContain('danger');
  });

  it('lists the Configuración panel in the sidebar order (G V L C E O Q Z) and never copies `group`', () => {
    const { options } = build('/settings/general', owner);
    const settings = option(options, 'store-settings');
    if (settings.kind !== 'menu') throw new Error('expected a menu');

    expect(menuLabels(settings)).toEqual([
      'history', 'general', 'appearance', 'legal', 'payments', 'shipping', 'pos', 'alerts', 'danger',
    ]);
    for (const entry of settings.entries) expect(Object.keys(entry)).not.toContain('group');
  });

  it('gives an employee with can_manage_store the same panel without "danger"', () => {
    const { options } = build('/settings/general', employee({ can_manage_store: true }));

    expect(menuLabels(option(options, 'store-settings'))).toEqual([
      'general', 'appearance', 'legal', 'payments', 'shipping', 'pos', 'alerts',
    ]);
  });

  it('marks only the current section and its current link as active', () => {
    const { options } = build('/products/expiry/reports', owner);

    expect(options.filter((o) => o.active).map((o) => o.id)).toEqual(['store-products']);
    const products = option(options, 'store-products');
    if (products.kind !== 'menu') throw new Error('expected a menu');
    expect(products.entries.filter((e) => e.active).map((e) => e.label)).toEqual(['expiryReports']);
    const myStore = option(options, 'store-operations');
    if (myStore.kind !== 'menu') throw new Error('expected a menu');
    expect(myStore.entries.some((e) => e.active)).toBe(false);
  });
});

describe('getStoreSectionNavItems – analytics', () => {
  const params = {
    storeBase,
    section: 'analytics' as const,
    subsubsegment: '',
    labels: subNav,
    storeId: PREVIEW_STORE_ID_FOR_TESTS,
  };

  it('lists "Analíticas" and "Balance", marking the balance on its page', () => {
    const items = getStoreSectionNavItems({ ...params, segment: 'analytics', subsegment: 'balance', accessContext: owner });

    expect(items.map((i) => i.href)).toEqual([`${storeBase}/analytics`, `${storeBase}/analytics/balance`]);
    expect(items.filter((i) => i.active).map((i) => i.label)).toEqual(['balance']);
  });

  it('hides "Balance" from an employee without can_view_reports', () => {
    const items = getStoreSectionNavItems({
      ...params,
      segment: 'analytics',
      subsegment: '',
      accessContext: employee({ can_view_reports: false }),
    });

    expect(items.map((i) => i.label)).toEqual(['analytics']);
  });
});

describe('getStoreSectionNavItems – orders and history', () => {
  /** Each one lists a single entry named like its tab, active on the list and not on a detail page. */
  it.each([
    ['orders' as const, 'orders'],
    ['history' as const, 'history'],
  ])('lists one "%s" entry, active only on the list', (section, label) => {
    const params = { storeBase, section, segment: section, subsubsegment: '', labels: subNav, storeId: undefined, accessContext: owner }

    const onList = getStoreSectionNavItems({ ...params, subsegment: '' })
    expect(onList.map((i) => [i.label, i.href, i.active])).toEqual([[label, `${storeBase}/${section}`, true]])

    const onDetail = getStoreSectionNavItems({ ...params, subsegment: 'abc123' })
    expect(onDetail[0]?.active).toBe(false)
  })

  /** Another section's menu never marks it active. */
  it('does not mark it active from another section', () => {
    const items = getStoreSectionNavItems({
      storeBase, section: 'orders', segment: 'products', subsegment: '', subsubsegment: '', labels: subNav, storeId: undefined, accessContext: owner,
    })
    expect(items[0]?.active).toBe(false)
  })
})
