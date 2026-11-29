/**
 * Product Listing Types
 *
 * Type definitions for product listing domain types and utilities.
 * Used for public product listing pages in the storefront.
 */

import type {
  Product,
  ProductStatus,
} from '@prisma/client';

export interface ParsedProductParams {
    search: string;
    status?: ProductStatus;
    sortBy: 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock';
    sortOrder: 'asc' | 'desc';
    page: number;
    pageSize: number;
}

/**
 * Product listing filters
 */
export interface ProductListingFilters {
  search?: string;
  page?: number;
  pageSize?: number;
  status?: ProductStatus;
  isDigital?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'price';
  sortOrder?: 'asc' | 'desc';
  storeId?: string;
}

/**
 * Product with minimal relations for listing
 */
export type ProductWithBasicRelations = Product & {
  images?: {
    url: string;
    altText?: string;
    isPrimary: boolean;
  }[];
  variants?: {
    price: number;
    promotionalPrice?: number;
  }[];
};

/**
 * Result of loading the page of products a URL asks for. `payload` is null when the products could
 * not be read; `page` is the effective page (the last one when the URL asked for one past the end).
 */
export interface LoadedProductsPage {
  payload: NonNullable<Awaited<ReturnType<typeof import('@/features/products/actions/get-products.action').getProductsAction>>['payload']> | null;
  page: number;
  pageSize: number;
}
