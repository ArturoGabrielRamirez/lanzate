/**
 * ProductAdminDetailPageFetcher, isFirstProduct (first-time guidance, stage 4: G3)
 *
 * The fetcher is an async server component, so it is called as a function and the element it returns is
 * read (its props): no render needed. `next-intl/server` is replaced by `createTranslator` over the real
 * messages (as in appearance-page-metadata.test.tsx); the data layer (countStoreProductsData), the info
 * action and the content component are stubs, so nothing reaches the database.
 *
 * Covers: isFirstProduct is true only when the store has exactly one product (the count of the product's
 * own store, taken from the info action); 0 (impossible but safe), 2 or more, or no storeId -> false and
 * the count is not even asked for.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import es from '@/messages/es.json';

mock.module('next-intl/server', () => ({
  getTranslations: async (namespace?: string) => createTranslator({ locale: 'es', messages: es, namespace: namespace as never }),
}));

let infoResult: { payload?: { name?: string; storeId?: string; tracksExpiry?: boolean } };
mock.module('@/features/products/actions/get-product-admin-info.action', () => ({
  getProductAdminInfoAction: async () => infoResult,
}));

let count = 1;
const countStoreProductsData = mock(async (_storeId: string) => count);
mock.module('@/features/stores/data', () => mockBarrelExports('features/stores/data/index.ts', { countStoreProductsData }));

let canEditValue = true;
let canManageStockValue = true;
const getCanUpdateProductsService = mock(async (_subdomain: string) => canEditValue);
const getCanManageStockService = mock(async (_subdomain: string) => canManageStockValue);
mock.module('@/features/products/services/get-can-update-products.service', () => ({ getCanUpdateProductsService }));
mock.module('@/features/products/services/get-can-manage-stock.service', () => ({ getCanManageStockService }));

function ProductAdminDetailContent() {
  return null;
}
mock.module('@/features/products/components/admin-detail/product-admin-detail-content', () => ({ ProductAdminDetailContent }));

const { ProductAdminDetailPageFetcher } = await import(
  '@/features/products/components/admin-detail/product-admin-detail-page-fetcher'
);

async function run() {
  const element = (await ProductAdminDetailPageFetcher({
    productId: 'p1',
    subdomain: 'mi-tienda',
    locale: 'es',
    isOwnerOrAdmin: true,
  } as never)) as unknown as { type: unknown; props: Record<string, unknown> };
  return element;
}

beforeEach(() => {
  countStoreProductsData.mockClear();
  getCanUpdateProductsService.mockClear();
  getCanManageStockService.mockClear();
  canEditValue = true;
  canManageStockValue = true;
  infoResult = { payload: { name: 'Remera', storeId: 'store-1', tracksExpiry: false } };
  count = 1;
});

describe('ProductAdminDetailPageFetcher isFirstProduct', () => {
  it('is true when the store has exactly one product, counted for the product\'s own store', async () => {
    const el = await run();
    expect(el.type).toBe(ProductAdminDetailContent);
    expect(el.props.isFirstProduct).toBe(true);
    expect(countStoreProductsData).toHaveBeenCalledTimes(1);
    expect(countStoreProductsData.mock.calls[0][0]).toBe('store-1');
  });

  it.each([2, 3, 50])('is false with %i products', async (n) => {
    count = n;
    expect((await run()).props.isFirstProduct).toBe(false);
  });

  it('is false with 0 (nothing to announce)', async () => {
    count = 0;
    expect((await run()).props.isFirstProduct).toBe(false);
  });

  it('is false, and the count is not asked for, when the info has no storeId (no access / not found)', async () => {
    infoResult = { payload: undefined };
    const el = await run();
    expect(el.props.isFirstProduct).toBe(false);
    expect(countStoreProductsData).not.toHaveBeenCalled();
  });

  it('the rest of the props are what they were (name, store, expiry, crumbs)', async () => {
    infoResult = { payload: { name: 'Remera', storeId: 'store-1', tracksExpiry: true } };
    const { props } = await run();
    expect(props.productName).toBe('Remera');
    expect(props.storeId).toBe('store-1');
    expect(props.tracksExpiry).toBe(true);
    expect(props.isOwnerOrAdmin).toBe(true);
    expect(props.subdomain).toBe('mi-tienda');
    expect((props.additionalCrumbs as Array<{ href?: string }>)[0].href).toBe('/es/stores/mi-tienda/products');
  });
});

describe('ProductAdminDetailPageFetcher canEdit / canManageStock (permissions for the callout action)', () => {
  it('first product: asks both services with the subdomain and passes their answers on', async () => {
    const { props } = await run();
    expect(getCanUpdateProductsService).toHaveBeenCalledTimes(1);
    expect(getCanUpdateProductsService.mock.calls[0][0]).toBe('mi-tienda');
    expect(getCanManageStockService).toHaveBeenCalledTimes(1);
    expect(getCanManageStockService.mock.calls[0][0]).toBe('mi-tienda');
    expect(props.canEdit).toBe(true);
    expect(props.canManageStock).toBe(true);
  });

  it('first product without permission to edit: canEdit false (canManageStock is independent)', async () => {
    canEditValue = false;
    const { props } = await run();
    expect(props.canEdit).toBe(false);
    expect(props.canManageStock).toBe(true);
  });

  it('first product without permission over stock: canManageStock false, canEdit true', async () => {
    canManageStockValue = false;
    const { props } = await run();
    expect(props.canEdit).toBe(true);
    expect(props.canManageStock).toBe(false);
  });

  it('first product with neither permission: both false', async () => {
    canEditValue = false;
    canManageStockValue = false;
    const { props } = await run();
    expect(props.canEdit).toBe(false);
    expect(props.canManageStock).toBe(false);
  });

  it.each([2, 5])('with %i products (not the first) neither service is called and both are false', async (n) => {
    count = n;
    const { props } = await run();
    expect(props.isFirstProduct).toBe(false);
    expect(getCanUpdateProductsService).not.toHaveBeenCalled();
    expect(getCanManageStockService).not.toHaveBeenCalled();
    expect(props.canEdit).toBe(false);
    expect(props.canManageStock).toBe(false);
  });

  it('without storeId the services are not called either', async () => {
    infoResult = { payload: undefined };
    const { props } = await run();
    expect(getCanUpdateProductsService).not.toHaveBeenCalled();
    expect(getCanManageStockService).not.toHaveBeenCalled();
    expect(props.canEdit).toBe(false);
  });
});
