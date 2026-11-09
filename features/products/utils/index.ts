/**
 * Product Utilities Index
 *
 * Barrel export for all product-related utility functions.
 */

export { generateVariantCombinations, mergeVariantCombinations, combinationKey, findMissingCombinationKeys } from '@/features/products/utils/generate-variant-combinations';
export { addVariantCombination } from '@/features/products/utils/add-variant-combination';
export { getInventoryStatus } from '@/features/products/utils/get-inventory-status';
export { isStockTracked } from '@/features/products/utils/is-stock-tracked';
export { isSimpleProductVariant } from '@/features/products/utils/is-simple-product-variant';
export { buildPlaceholderDays } from '@/features/products/utils/build-placeholder-days';
export { buildProductSalesChartData } from '@/features/products/utils/build-product-sales-chart-data';
export { mapFormStateToActionInput } from '@/features/products/utils/map-form-state-to-action-input';
export { parseProductQueryParams } from '@/features/products/utils/params';
export { productStatusBadgeVariant } from '@/features/products/utils/product-status-display';
export { resolveDigitalFile } from '@/features/products/utils/resolve-digital-file';
