import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types';
import { normalizeSearchText } from '@/features/offline/utils/normalize-search-text';

/** Pure builder of a saved catalog product (no mocks in here). `searchText` is built like the preload does. */
export function makeCatalogProduct(
  productId: string,
  overrides: Partial<Omit<OfflineCatalogProduct, 'variants'>> & {
    variants?: Array<Partial<OfflineCatalogProduct['variants'][number]>>;
  } = {}
): OfflineCatalogProduct {
  const { variants: variantOverrides, ...rest } = overrides;
  const name = rest.name ?? `Producto ${productId}`;
  const variants = (variantOverrides ?? [{}]).map((variant, index) => ({
    id: `${productId}-v${index + 1}`,
    sku: `SKU-${productId}-${index + 1}`,
    barcode: null,
    price: 100,
    trackInventory: true,
    label: null,
    stockByBranch: {},
    ...variant,
  }));

  return {
    storeId: 'store-1',
    productId,
    ownerId: 'owner-1',
    savedAt: '2026-12-05T10:00:00.000Z',
    name,
    imageUrl: null,
    isDigital: false,
    trackInventory: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    searchText: normalizeSearchText([name, ...variants.flatMap((v) => [v.sku, v.barcode ?? ''])].join(' ')),
    ...rest,
    variants,
  };
}
