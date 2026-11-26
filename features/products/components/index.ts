/**
 * Product Components Index
 *
 * Barrel export for all product-related components.
 */

export { ProductDataTable } from '@/features/products/components/product-data-table';
export { ProductCard } from '@/features/products/components/product-card';
export { ProductGrid } from '@/features/products/components/product-grid';
export { ProductImageGallery } from '@/features/products/components/product-image-gallery';
export { ProductFilters } from '@/features/products/components/product-filters';

// Product List components (BaseCard-based)
export { ProductListContainer } from '@/features/products/components/product-list-container';
export { ProductCardRow } from '@/features/products/components/product-card-row';

// Create Product Form components
export {
  CreateProductProvider,
  useCreateProductContext,
} from '@/features/products/components/create-form';

// Gate components
export { AddProductButtonGate } from '@/features/products/components/add-product-button-gate';
