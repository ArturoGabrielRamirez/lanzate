import type { ImportProductSummary } from '@/features/product-import/types/product-import-ui.types';
import type { ImportDraftProduct } from '@/features/product-import/types/product-import.types';

/** What the preview table shows of a product. */
export function summarizeImportProduct(product: ImportDraftProduct): ImportProductSummary {
  const prices = product.variants.map((variant) => variant.price);
  return {
    variantCount: product.variants.length,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    totalStock: product.variants.reduce((total, variant) => total + variant.stock, 0),
    firstSku: product.variants[0]?.sku ?? '',
    generatedSkuCount: product.variants.filter((variant) => variant.skuGenerated).length,
    unlimitedVariantCount: product.variants.filter((variant) => variant.unlimitedStock).length,
  };
}
