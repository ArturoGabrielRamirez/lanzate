/**
 * Product Services Index
 *
 * Barrel export for all product service layer functions.
 * Services contain business logic and orchestrate data layer operations.
 */

export { createProductService } from '@/features/products/services/create-product.service';
export { duplicateProductService } from '@/features/products/services/duplicate-product.service';
export { updateProductService } from '@/features/products/services/update-product.service';
export {
  deleteProductService,
  bulkDeleteProductsService,
  bulkUpdateProductStatusService,
} from '@/features/products/services/delete-product.service';

// Inventory services
export { updateInventoryService } from '@/features/products/services/update-inventory.service';
export { adjustVariantStockService } from '@/features/products/services/adjust-variant-stock.service';
export { getInventoryStatusService } from '@/features/products/services/get-inventory-status.service';
export { getStoreInventoryService } from '@/features/products/services/get-store-inventory.service';

// Review services
export { createReviewService } from '@/features/products/services/create-review.service';

// Bundle services
export { createBundleService } from '@/features/products/services/create-bundle.service';
export { updateBundleService } from '@/features/products/services/update-bundle.service';
export { deleteBundleService } from '@/features/products/services/delete-bundle.service';

// Scan product service
export { scanProductService } from '@/features/products/services/scan-product.service';

// AI create product service
export { aiCreateProductService } from '@/features/products/services/ai-create-product.service';

// Digital product services
export { getDownloadUrlService } from '@/features/products/services/get-download-url.service';
