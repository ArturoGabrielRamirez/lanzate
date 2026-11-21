/**
 * Products sub-nav of the store sidebar
 *
 * The reports of the batches (/products/expiry/reports) have their own entry next to "Vencimientos",
 * and only one of the two is active at a time: the reports page is under /expiry, so "expiry" alone
 * would light both. The product list entry uses O: F opens the filters dialog of every list page.
 */

import { describe, it, expect } from 'bun:test';

import { getSubNavButtons } from '@/features/stores/constants/store-admin-sidebar.constants';
import type { SubNavLabels } from '@/features/stores/types/sidebar.types';

const labels = new Proxy({}, { get: (_t, key) => String(key) }) as SubNavLabels;
const base = '/stores/my-store';

describe('getSubNavButtons – products', () => {
  it('lists the reports right after the expiry entry, with its own link and shortcut', () => {
    const items = getSubNavButtons(base, 'products', '', labels);

    expect(items.map((i) => i.label)).toEqual(['products', 'expiry', 'expiryReports', 'promotions', 'categories']);
    const reports = items[2];
    expect(reports.href).toBe(`${base}/products/expiry/reports`);
    expect(reports.shortcut).toEqual(['T']);
  });

  it('gives the product list O, never F (F opens the page filters)', () => {
    const items = getSubNavButtons(base, 'products', '', labels);

    expect(items[0].shortcut).toEqual(['O']);
    expect(items.some((i) => i.shortcut?.includes('F'))).toBe(false);
  });

  it('marks only expiry as active on the expiry page', () => {
    const items = getSubNavButtons(base, 'products', 'expiry', labels, '');

    expect(items.filter((i) => i.active).map((i) => i.label)).toEqual(['expiry']);
  });

  it('marks only the reports as active on the reports page', () => {
    const items = getSubNavButtons(base, 'products', 'expiry', labels, 'reports');

    expect(items.filter((i) => i.active).map((i) => i.label)).toEqual(['expiryReports']);
  });
});
