/**
 * Product Actions Index
 *
 * Barrel export for all product server actions.
 * These actions handle HTTP requests and call the service layer.
 */

export { createProductAction } from '@/features/products/actions/create-product.action';
export { getProductAdminDetailAction } from '@/features/products/actions/get-product-admin-detail.action';
export { getProductAdminImagesAction } from '@/features/products/actions/get-product-admin-images.action';
export { getProductAdminInfoAction } from '@/features/products/actions/get-product-admin-info.action';
export { getProductAdminVariantsAction } from '@/features/products/actions/get-product-admin-variants.action';
export { getProductsAction } from '@/features/products/actions/get-products.action';
export { getStoreAttributeDefinitionsAction } from '@/features/products/actions/get-store-attribute-definitions.action';
export { getProductFacetsAction } from '@/features/products/actions/get-product-facets.action';
export { getProductByIdAction } from '@/features/products/actions/get-product-by-id.action';
export { getProductBySlugAction } from '@/features/products/actions/get-product-by-slug.action';
export { updateProductAction } from '@/features/products/actions/update-product.action';
export { deleteProductAction } from '@/features/products/actions/delete-product.action';
export { bulkUpdateProductsAction } from '@/features/products/actions/bulk-update-products.action';
export type { BulkProductOperation } from '@/features/products/types/product.types';

// Inventory actions
export { updateInventoryAction } from '@/features/products/actions/update-inventory.action';
export { getInventoryStatusAction } from '@/features/products/actions/get-inventory-status.action';
export { getVariantStockOverviewAction } from '@/features/products/actions/get-variant-stock-overview.action';
export { adjustVariantStockAction } from '@/features/products/actions/adjust-variant-stock.action';

// Review actions
export { createReviewAction } from '@/features/products/actions/create-review.action';
export { getProductReviewsAction } from '@/features/products/actions/get-product-reviews.action';

// Bundle actions
export { createBundleAction } from '@/features/products/actions/create-bundle.action';
export { updateBundleAction } from '@/features/products/actions/update-bundle.action';
export { deleteBundleAction } from '@/features/products/actions/delete-bundle.action';
export { getBundlesAction } from '@/features/products/actions/get-bundles.action';

// Scan product action
export { scanProductAction } from '@/features/products/actions/scan-product.action';

// AI create product action
export { aiCreateProductAction } from '@/features/products/actions/ai-create-product.action';

// Digital product actions
export { getDownloadUrlAction } from '@/features/products/actions/get-download-url.action';
