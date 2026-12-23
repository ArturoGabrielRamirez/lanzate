/**
 * findOfflineVariantByBarcode Tests (spec 4.6)
 *
 * The scanner without a connection: the variant whose barcode is exactly the code, in the shape
 * `getVariantByBarcodeAction` answers, with `cost: 0` and the saved stock added up over the branches.
 */

import { describe, expect, it } from 'bun:test';

import { makeCatalogProduct } from '@/__tests__/helpers/offline-catalog-fixtures';
import { findOfflineVariantByBarcode } from '@/features/offline/utils/find-offline-variant-by-barcode';

const CATALOG = [
  makeCatalogProduct('p1', {
    name: 'Camiseta',
    imageUrl: 'https://img/p1.png',
    variants: [
      { id: 'v1', sku: 'CAM-S', barcode: '7790001', price: 1500, label: 'S', stockByBranch: { a: 2, b: 3 } },
      { id: 'v2', sku: 'CAM-M', barcode: '7790002', price: 1600, label: 'M', stockByBranch: {} },
    ],
  }),
  makeCatalogProduct('p2', { name: 'Servicio', isDigital: true, variants: [{ id: 'v3', sku: 'SRV', barcode: 'ABC-9', trackInventory: false }] }),
  makeCatalogProduct('p3', { name: 'Sin código', variants: [{ id: 'v4', sku: 'NOC', barcode: null }] }),
];

describe('findOfflineVariantByBarcode', () => {
  it('finds the variant and answers in the shape of the server action, with cost 0', () => {
    expect(findOfflineVariantByBarcode(CATALOG, '7790001')).toEqual({
      variantId: 'v1',
      productId: 'p1',
      productName: 'Camiseta',
      sku: 'CAM-S',
      price: 1500,
      cost: 0,
      totalStock: 5,
      trackInventory: true,
      imageUrl: 'https://img/p1.png',
      variantLabel: 'S',
      isDigital: false,
      isStockFromSaved: true,
    });
  });

  it('adds the stock of every branch (0 when the variant has none saved)', () => {
    expect(findOfflineVariantByBarcode(CATALOG, '7790001')?.totalStock).toBe(5);
    expect(findOfflineVariantByBarcode(CATALOG, '7790002')?.totalStock).toBe(0);
  });

  it('is exact, and ignores case and surrounding spaces', () => {
    expect(findOfflineVariantByBarcode(CATALOG, '  abc-9 ')?.variantId).toBe('v3');
    expect(findOfflineVariantByBarcode(CATALOG, '779000')).toBeNull();
    expect(findOfflineVariantByBarcode(CATALOG, '77900011')).toBeNull();
  });

  it('a variant that does not track stock (or a digital product) comes as such', () => {
    const found = findOfflineVariantByBarcode(CATALOG, 'ABC-9');

    expect(found?.trackInventory).toBe(false);
    expect(found?.isDigital).toBe(true);
  });

  it('answers null for an unknown code, an empty code and an empty catalog', () => {
    expect(findOfflineVariantByBarcode(CATALOG, '0000')).toBeNull();
    expect(findOfflineVariantByBarcode(CATALOG, '')).toBeNull();
    expect(findOfflineVariantByBarcode(CATALOG, '   ')).toBeNull();
    expect(findOfflineVariantByBarcode([], '7790001')).toBeNull();
  });

  it('a variant without a barcode is never found by an empty-ish code', () => {
    expect(findOfflineVariantByBarcode(CATALOG, 'null')).toBeNull();
  });
});
