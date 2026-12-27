/**
 * normalizeSearchText / buildCatalogRecord Tests
 *
 * `searchText` is the only field the offline search reads: lowercase, no accents, spaces collapsed, made of the
 * name plus the sku and barcode of every variant. The saved record carries no cost.
 */

import { describe, expect, it } from 'bun:test';

import { buildCatalogRecord } from '@/features/offline/utils/build-catalog-record';
import { normalizeSearchText } from '@/features/offline/utils/normalize-search-text';
import type { PosOfflineCatalogProduct } from '@/features/sales/types/pos-offline-catalog.types';

const context = { storeId: 's1', ownerId: 'u1', savedAt: '2026-12-05T10:00:00.000Z' };

function product(overrides: Partial<PosOfflineCatalogProduct> = {}): PosOfflineCatalogProduct {
  return {
    id: 'p1',
    name: 'Camiseta Ñandú',
    imageUrl: 'https://img/p1.png',
    isDigital: false,
    trackInventory: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    variants: [
      { id: 'v1', sku: 'CAM-001-M', barcode: '779123', price: 1500, trackInventory: true, label: 'M / Azul', stockByBranch: { b1: 3, b2: 0 } },
      { id: 'v2', sku: 'CAM-001-L', barcode: null, price: 1600, trackInventory: false, label: null, stockByBranch: {} },
    ],
    ...overrides,
  };
}

describe('normalizeSearchText', () => {
  it('lowercases, removes diacritics and collapses spaces', () => {
    expect(normalizeSearchText('  Camisa   ÁÉÍÓÚ  Ñandú\tAzul\n')).toBe('camisa aeiou nandu azul');
  });

  it('empty and blank give an empty string', () => {
    expect(normalizeSearchText('')).toBe('');
    expect(normalizeSearchText('   ')).toBe('');
  });

  it('is idempotent', () => {
    const once = normalizeSearchText('Árbol  GRANDE');

    expect(normalizeSearchText(once)).toBe(once);
  });
});

describe('buildCatalogRecord', () => {
  it('copies the fields of spec 3.2 and stamps store, owner and time', () => {
    const record = buildCatalogRecord(product(), context);

    expect(record).toMatchObject({
      storeId: 's1',
      productId: 'p1',
      ownerId: 'u1',
      savedAt: '2026-12-05T10:00:00.000Z',
      name: 'Camiseta Ñandú',
      imageUrl: 'https://img/p1.png',
      isDigital: false,
      trackInventory: true,
      createdAt: '2026-11-01T00:00:00.000Z',
    });
    expect(record.variants).toEqual([
      { id: 'v1', sku: 'CAM-001-M', barcode: '779123', price: 1500, trackInventory: true, label: 'M / Azul', stockByBranch: { b1: 3, b2: 0 } },
      { id: 'v2', sku: 'CAM-001-L', barcode: null, price: 1600, trackInventory: false, label: null, stockByBranch: {} },
    ]);
  });

  it('searchText joins name, every sku and every present barcode, normalized (a null barcode adds nothing)', () => {
    expect(buildCatalogRecord(product(), context).searchText).toBe('camiseta nandu cam-001-m 779123 cam-001-l');
  });

  it('never carries a cost, even when the product object has one', () => {
    const dirty = product() as unknown as { cost: number; variants: Array<Record<string, unknown>> };

    dirty.cost = 900;
    dirty.variants[0].cost = 800;

    const serialized = JSON.stringify(buildCatalogRecord(dirty as unknown as PosOfflineCatalogProduct, context));

    expect(serialized).not.toContain('cost');
    expect(Object.keys(buildCatalogRecord(product(), context)).sort()).toEqual(
      ['createdAt', 'imageUrl', 'isDigital', 'name', 'ownerId', 'productId', 'savedAt', 'searchText', 'storeId', 'trackInventory', 'variants'].sort()
    );
  });

  it('the stock map is copied, not shared with the input', () => {
    const source = product();
    const record = buildCatalogRecord(source, context);

    record.variants[0].stockByBranch.b1 = 99;

    expect(source.variants[0].stockByBranch.b1).toBe(3);
  });

  it('a product without variants still builds (searchText is the name)', () => {
    const record = buildCatalogRecord(product({ variants: [], name: 'Servicio' }), context);

    expect(record.searchText).toBe('servicio');
    expect(record.variants).toEqual([]);
  });
});
