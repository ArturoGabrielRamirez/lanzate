import type { ImportDraftProduct } from '@/features/product-import/types/product-import.types';

export interface ImportProductSummary {
  variantCount: number;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
}

/** What the preview table shows of a product: how many variants, the price range and the stock it will load. */
export function summarizeImportProduct(product: ImportDraftProduct): ImportProductSummary {
  const prices = product.variants.map((variant) => variant.price);
  return {
    variantCount: product.variants.length,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    totalStock: product.variants.reduce((total, variant) => total + variant.stock, 0),
  };
}
