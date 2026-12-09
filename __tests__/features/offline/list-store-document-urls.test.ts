/**
 * listStoreDocumentUrls / listLostStoreDocumentUrls Tests
 *
 * The saved pages to forget when a store is lost: both homes of the store in both languages. Only a store that is
 * gone counts: one that only lost `canSell` keeps its pages (the person still has access to it).
 */

import { describe, expect, it } from 'bun:test';

import type { OfflineStoreAccess } from '@/features/offline/types/offline-storage.types';
import { listLostStoreDocumentUrls, listStoreDocumentUrls } from '@/features/offline/utils/list-store-document-urls';

function access(id: string, patch: Partial<OfflineStoreAccess> = {}): OfflineStoreAccess {
  return { id, subdomain: `sub-${id}`, name: `Store ${id}`, role: 'EMPLOYEE', canSell: true, ...patch };
}

describe('listStoreDocumentUrls', () => {
  it('lists the bare home and operations in both languages', () => {
    expect(listStoreDocumentUrls('tienda').sort()).toEqual(
      ['/es/stores/tienda', '/es/stores/tienda/operations', '/en/stores/tienda', '/en/stores/tienda/operations'].sort()
    );
  });
});

describe('listLostStoreDocumentUrls', () => {
  it('a store that is gone: its four pages', () => {
    const urls = listLostStoreDocumentUrls([access('a'), access('b')], [access('a')]);

    expect(urls.sort()).toEqual(listStoreDocumentUrls('sub-b').sort());
    expect(urls).toHaveLength(4);
  });

  it('uses the subdomain from the previous list (the next one no longer has the store)', () => {
    const urls = listLostStoreDocumentUrls([access('b', { subdomain: 'kiosco' })], []);

    expect(urls).toContain('/es/stores/kiosco');
    expect(urls).toContain('/en/stores/kiosco/operations');
  });

  it('a store that only lost canSell keeps its pages', () => {
    expect(listLostStoreDocumentUrls([access('a')], [access('a', { canSell: false })])).toEqual([]);
  });

  it('a store that gained canSell, a new store and no change: nothing to forget', () => {
    expect(listLostStoreDocumentUrls([access('a', { canSell: false })], [access('a'), access('n')])).toEqual([]);
    expect(listLostStoreDocumentUrls([access('a')], [access('a')])).toEqual([]);
    expect(listLostStoreDocumentUrls([], [access('a')])).toEqual([]);
  });

  it('several lost stores: each one with its pages, and only those', () => {
    const urls = listLostStoreDocumentUrls([access('a'), access('b'), access('c', { canSell: false })], [access('a')]);

    expect(urls).toHaveLength(8);
    expect(urls.some((url) => url.includes('sub-a'))).toBe(false);
    expect(urls.some((url) => url.includes('sub-b'))).toBe(true);
    expect(urls.some((url) => url.includes('sub-c'))).toBe(true);
  });

  it('one store lost and another that only lost canSell: pages of the first only', () => {
    const urls = listLostStoreDocumentUrls([access('a'), access('b')], [access('b', { canSell: false })]);

    expect(urls.sort()).toEqual(listStoreDocumentUrls('sub-a').sort());
  });

  it('the same subdomain in two lost stores is listed once', () => {
    const urls = listLostStoreDocumentUrls([access('a', { subdomain: 'x' }), access('b', { subdomain: 'x' })], []);

    expect(urls).toHaveLength(4);
  });
});
