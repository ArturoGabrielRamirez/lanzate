/**
 * Product Data Functions Index
 *
 * Barrel export for all product data layer functions.
 * Provides clean imports for server actions and services.
 */

export { createProductData } from '@/features/products/data/create-product.data';
export { getProductsData } from '@/features/products/data/get-products.data';
export { getProductByIdData } from '@/features/products/data/get-product-by-id.data';
export { getProductBySlugData } from '@/features/products/data/get-product-by-slug.data';
export { updateProductData } from '@/features/products/data/update-product.data';
export { deleteProductData } from '@/features/products/data/delete-product.data';

// Inventory data
export { getInventoryData } from '@/features/products/data/get-inventory.data';
export { getStoreInventoryData } from '@/features/products/data/get-store-inventory.data';
export { updateInventoryData } from '@/features/products/data/update-inventory.data';
export { adjustVariantStockData } from '@/features/products/data/adjust-variant-stock.data';
export { getVariantStockOverviewData } from '@/features/products/data/get-variant-stock-overview.data';
export { getVariantWithStoreData } from '@/features/products/data/get-variant-with-store.data';
export { transferInventoryData } from '@/features/products/data/transfer-inventory.data';

// Review data
export { createReviewData } from '@/features/products/data/create-review.data';
export { getProductReviewsData } from '@/features/products/data/get-product-reviews.data';

// Bundle data
export { createBundleData } from '@/features/products/data/create-bundle.data';
export { updateBundleData } from '@/features/products/data/update-bundle.data';
export { deleteBundleData } from '@/features/products/data/delete-bundle.data';
export { getBundlesData } from '@/features/products/data/get-bundles.data';

// Digital product data
export { getDigitalProductData } from '@/features/products/data/get-digital-product.data';
export { incrementDownloadCountData } from '@/features/products/data/increment-download-count.data';

// Full product transactions
export { createFullProductData } from '@/features/products/data/create-full-product.data';
export { updateFullProductData } from '@/features/products/data/update-full-product.data';
export { duplicateFullProductData } from '@/features/products/data/duplicate-full-product.data';

// Product queries
export {
  getOrderItemWithOrderData,
  checkProductOwnershipData,
  bulkUpdateProductStatusData,
  bulkDeleteProductsData,
} from '@/features/products/data/product-queries.data';

export { getProductStoreIdData } from '@/features/products/data/get-product-store-id.data';
export { getVariantStoreIdData } from '@/features/products/data/get-variant-store-id.data';
export { getBundleStoreIdData } from '@/features/products/data/get-bundle-store-id.data';

// Scan product
export { scanProductData } from '@/features/products/data/scan-product.data';

// AI create product
export { aiCreateProductData } from '@/features/products/data/ai-create-product.data';

// Barcode cache
export { findBarcodeCache } from '@/features/products/data/find-barcode-cache.data';
export { saveBarcodeCache } from '@/features/products/data/save-barcode-cache.data';
export { updateBarcodeCacheImage } from '@/features/products/data/update-barcode-cache-image.data';

// Product count query
export { getProductCountByUserId } from '@/features/products/data/get-product-count-by-user-id.data';

// Export types
export type {
  CreateProductInput,
  UpdateProductInput,
  GetProductsFilters,
  PaginatedProducts,
  ProductWithAllRelations,
  Product,
  ProductVariant,
  ProductImage,
  DigitalProduct,
  ProductAttribute,
  ProductAttributeValue,
  ProductStatus,
  InventoryStatus,
  InventoryStatusResponse,
  CreateReviewInput,
  PaginatedReviews,
  CreateBundleInput,
  CreateBundleDataInput,
  UpdateBundleInput,
  GetDownloadUrlInput,
  DownloadUrlResponse,
} from '@/features/products/types/product.types';
