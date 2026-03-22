/**
 * Product Detail Types
 *
 * Type definitions for product detail page components and utilities.
 * Used for public product pages in the storefront.
 */

import type { AdminProductInfoData } from '@/features/products/data/get-product-admin-info.data';
import type { ProductWithAllRelations } from '@/features/products/types/product.types';

import type {
  AttributeType,
  ProductVariant,
} from '@prisma/client';

export type { AdminProductInfoData };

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

/**
 * Variant shape for the admin product detail page.
 * Includes serialized prices, computed totalStock, per-branch inventory, and attribute labels.
 */
export type AdminProductVariant = {
  id: string;
  sku: string;
  barcode: string | null;
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  totalStock: number;
  inventory: { branchName: string; quantity: number }[];
  attributeValues: {
    attribute: { name: string; type: AttributeType };
    value: string;
  }[];
};

/**
 * Full product with admin-enriched variants (inventory + attribute labels).
 */
export type AdminProductDetail = Omit<ProductWithAllRelations, 'variants'> & {
  variants: AdminProductVariant[];
};

/**
 * Variant shape for the admin variant detail page.
 * Includes per-branch inventory with lowStockThreshold, and parent product reference.
 */
export type AdminVariantDetail = {
  id: string;
  sku: string;
  barcode: string | null;
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  totalStock: number;
  isLastVariant: boolean;
  inventory: {
    branchId: string;
    branchName: string;
    quantity: number;
    lowStockThreshold: number;
    isMain: boolean;
  }[];
  attributeValues: {
    attribute: { name: string; type: AttributeType };
    value: string;
  }[];
  product: {
    id: string;
    name: string;
    storeId: string;
  };
};
