/**
 * searchOfflineCatalog Tests (spec 4.6)
 *
 * The POS search over the saved catalog: no accents and no case, name / SKU / barcode, an exact SKU or barcode first,
 * the server's order (`createdAt desc`) for the rest, at most 20 products, nothing for an empty query, the stock of the
 * chosen branch (or the sum without one), and a shape `mapPosSearchResults` takes untouched.
 */

import { describe, expect, it } from 'bun:test';

import { makeCatalogProduct } from '@/__tests__/helpers/offline-catalog-fixtures';
import { searchOfflineCatalog } from '@/features/offline/utils/search-offline-catalog';
import { mapPosSearchResults } from '@/features/sales/utils/map-pos-search-results';

describe('searchOfflineCatalog: matching', () => {
  const catalog = [
    makeCatalogProduct('p1', { name: 'Camiseta Básica', variants: [{ sku: 'CAM-001', barcode: '7790001' }] }),
    makeCatalogProduct('p2', { name: 'Pantalón', variants: [{ sku: 'PAN-002', barcode: '7790002' }] }),
  ];

  it('ignores case and accents in both the query and the product', () => {
    expect(searchOfflineCatalog(catalog, { query: 'BASICA', branchId: null }).map((p) => p.id)).toEqual(['p1']);
    expect(searchOfflineCatalog(catalog, { query: 'camiseta básica', branchId: null }).map((p) => p.id)).toEqual(['p1']);
    expect(searchOfflineCatalog(catalog, { query: 'pantalon', branchId: null }).map((p) => p.id)).toEqual(['p2']);
    expect(searchOfflineCatalog(catalog, { query: 'PANTALÓN', branchId: null }).map((p) => p.id)).toEqual(['p2']);
  });

  it('matches by name, by SKU and by barcode (partial)', () => {
    expect(searchOfflineCatalog(catalog, { query: 'camis', branchId: null }).map((p) => p.id)).toEqual(['p1']);
    expect(searchOfflineCatalog(catalog, { query: 'pan-00', branchId: null }).map((p) => p.id)).toEqual(['p2']);
    expect(searchOfflineCatalog(catalog, { query: '779000', branchId: null }).map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('finds nothing for a query that matches nothing', () => {
    expect(searchOfflineCatalog(catalog, { query: 'zapatilla', branchId: null })).toEqual([]);
  });

  it('an empty or blank query finds nothing (not the whole catalog)', () => {
    expect(searchOfflineCatalog(catalog, { query: '', branchId: null })).toEqual([]);
    expect(searchOfflineCatalog(catalog, { query: '   ', branchId: null })).toEqual([]);
  });

  it('an empty catalog finds nothing', () => {
    expect(searchOfflineCatalog([], { query: 'a', branchId: null })).toEqual([]);
  });
});

describe('searchOfflineCatalog: order and limit', () => {
  it('a product whose SKU is exactly the query goes first, ignoring its date', () => {
    const catalog = [
      makeCatalogProduct('newest', { name: 'Remera 100', createdAt: '2026-12-01T00:00:00.000Z', variants: [{ sku: 'R-1', barcode: null }] }),
      makeCatalogProduct('exact', { name: 'Otra', createdAt: '2026-01-01T00:00:00.000Z', variants: [{ sku: '100', barcode: null }] }),
    ];

    expect(searchOfflineCatalog(catalog, { query: '100', branchId: null }).map((p) => p.id)).toEqual(['exact', 'newest']);
  });

  it('a product whose barcode is exactly the query goes first', () => {
    const catalog = [
      makeCatalogProduct('contains', { name: 'Item', createdAt: '2026-12-01T00:00:00.000Z', variants: [{ sku: 'A', barcode: '77900011' }] }),
      makeCatalogProduct('exact', { name: 'Item 2', createdAt: '2026-01-01T00:00:00.000Z', variants: [{ sku: 'B', barcode: '7790001' }] }),
    ];

    expect(searchOfflineCatalog(catalog, { query: '7790001', branchId: null }).map((p) => p.id)).toEqual(['exact', 'contains']);
  });

  it('the rest goes by createdAt descending, whatever the order saved', () => {
    const catalog = [
      makeCatalogProduct('old', { name: 'Taza', createdAt: '2026-01-01T00:00:00.000Z' }),
      makeCatalogProduct('new', { name: 'Taza', createdAt: '2026-12-01T00:00:00.000Z' }),
      makeCatalogProduct('mid', { name: 'Taza', createdAt: '2026-06-01T00:00:00.000Z' }),
    ];

    expect(searchOfflineCatalog(catalog, { query: 'taza', branchId: null }).map((p) => p.id)).toEqual(['new', 'mid', 'old']);
  });

  it('at most 20 products by default, and the newest 20 of them', () => {
    const catalog = Array.from({ length: 30 }, (_, index) =>
      makeCatalogProduct(`p${index}`, { name: 'Taza', createdAt: new Date(Date.UTC(2026, 0, 1 + index)).toISOString() })
    );
    const found = searchOfflineCatalog(catalog, { query: 'taza', branchId: null });

    expect(found).toHaveLength(20);
    expect(found[0].id).toBe('p29');
    expect(found[19].id).toBe('p10');
  });

  it('respects an explicit limit', () => {
    const catalog = Array.from({ length: 5 }, (_, index) => makeCatalogProduct(`p${index}`, { name: 'Taza' }));

    expect(searchOfflineCatalog(catalog, { query: 'taza', branchId: null, limit: 2 })).toHaveLength(2);
  });
});

describe('searchOfflineCatalog: stock and shape', () => {
  const product = makeCatalogProduct('p1', {
    name: 'Taza',
    variants: [{ id: 'v1', stockByBranch: { 'branch-a': 4, 'branch-b': 6 } }, { id: 'v2', stockByBranch: {} }],
  });

  it('with a branch: the saved stock of that branch (0 when the variant has none there)', () => {
    const [found] = searchOfflineCatalog([product], { query: 'taza', branchId: 'branch-a' });

    expect(found.variants.map((v) => v.rawBranchStock)).toEqual([4, 0]);
  });

  it('without a branch: the sum of every branch', () => {
    const [found] = searchOfflineCatalog([product], { query: 'taza', branchId: null });

    expect(found.variants.map((v) => v.rawBranchStock)).toEqual([10, 0]);
  });

  it('every variant is marked as saved stock, with no campaign and no live stock', () => {
    const [found] = searchOfflineCatalog([product], { query: 'taza', branchId: 'branch-a' });

    for (const variant of found.variants) {
      expect(variant.isStockFromSaved).toBe(true);
      expect(variant.campaign).toBeNull();
      expect(variant.stock).toBeNull();
    }
  });

  it('goes through mapPosSearchResults untouched: stock from the saved number, isStockFromSaved kept, cost 0', () => {
    const found = searchOfflineCatalog([product], { query: 'taza', branchId: 'branch-a' });
    const rows = mapPosSearchResults(found);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      variantId: 'v1',
      productId: 'p1',
      productName: 'Taza',
      price: 100,
      cost: 0,
      totalStock: 4,
      trackInventory: true,
      isStockFromSaved: true,
    });
    expect(rows[1].totalStock).toBe(0);
  });

  it('trackInventory follows product AND variant (an unlimited variant is not tracked)', () => {
    const unlimited = makeCatalogProduct('p2', { name: 'Servicio', variants: [{ trackInventory: false }] });
    const rows = mapPosSearchResults(searchOfflineCatalog([unlimited], { query: 'servicio', branchId: null }));

    expect(rows[0].trackInventory).toBe(false);
  });
});
