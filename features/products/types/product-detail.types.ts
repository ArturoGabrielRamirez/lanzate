/**
 * Product Detail Types
 *
 * Type definitions for product detail page components and utilities.
 * Used for public product pages in the storefront.
 */

import type { ProductWithAllRelations, ProductReviewWithUser } from '@/features/products/types/product.types';

import type {
  AttributeType,
  ProductVariant,
} from '@prisma/client';

/**
 * Product type for detail page
 * Uses ProductWithAllRelations which includes all necessary relations
 */
export type ProductDetail = ProductWithAllRelations;

/**
 * Variant with relations for selector
 */
export type VariantWithRelations = ProductVariant & {
  attributeValues: {
    attribute: {
      name: string;
      type: AttributeType;
    };
    value: string;
  }[];
  inventory?: {
    quantity: number;
    lowStockThreshold: number;
  }[];
};

/**
 * Grouped variant options for display
 */
export interface VariantAttributeGroup {
  attributeName: string;
  attributeType: AttributeType;
  values: string[];
}
