/**
 * Product Detail Types
 *
 * Type definitions for product detail page components and utilities.
 * Used for public product pages in the storefront.
 */

import type { ProductWithAllRelations } from "@/features/products/types/product.types";

import type {
  AttributeType,
  ProductStatus,
  ProductVariant,
} from "@prisma/client";

export type AdminProductVariantInfo = {
  id: string;
  sku: string;
  /** Flat attribute values (value string only) for building combination labels */
  attributeValues: Array<{ value: string }>;
};

export type AdminProductInfoData = {
  storeId: string;
  name: string;
  description: string | null;
  brand: string | null;
  status: ProductStatus;
  isNew: boolean;
  isFeatured: boolean;
  _count: { variants: number };
  variants: AdminProductVariantInfo[];
  // Configuration flags
  trackInventory: boolean;
  tracksExpiry: boolean;
  expiryAlertDaysOverride: number | null;
  allowPromotions: boolean;
  isDigital: boolean;
  // SEO fields
  seoTitle: string | null;
  seoDescription: string | null;
  urlSlug: string | null;
  // Relations
  attributes: Array<{
    id: string;
    name: string;
    type: AttributeType;
    values: Array<{ id: string; value: string }>;
  }>;
  physicalProduct: {
    weight: number | null;
    weightUnit: string | null;
    width: number | null;
    widthUnit: string | null;
    height: number | null;
    heightUnit: string | null;
    depth: number | null;
    depthUnit: string | null;
  } | null;
};

/**
 * Product type for detail page
 * Uses ProductWithAllRelations which includes all necessary relations
 */
export type ProductDetail = ProductWithAllRelations;

/**
 * Variant with relations for selector
 *
 * Decimal fields are overridden to `number` — every real consumer is a
 * client component (variant selector, add-to-cart section, cart), and
 * Prisma Decimal instances can't cross the server/client boundary anyway.
 * The page that builds this always serializes them before this type applies.
 */
export type VariantWithRelations = Omit<ProductVariant, 'price' | 'promotionalPrice' | 'cost'> & {
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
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
  /** Resolved effective price from the winning sale event (null when no event applies) */
  activeEventPrice?: number | null;
  /** Name of the winning sale event (null when no event applies) */
  activeEventName?: string | null;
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
  /** Whether its stock is counted; false = unlimited (see isStockTracked). */
  isStockTracked: boolean;
  /** The product tracks expiry: its stock moves only through batches, not by a direct adjustment. */
  tracksExpiry: boolean;
  inventory: {
    branchId: string;
    branchName: string;
    quantity: number;
    lowStockThreshold: number;
  }[];
  attributeValues: {
    attribute: { name: string; type: AttributeType };
    value: string;
  }[];
};

/**
 * Full product with admin-enriched variants (inventory + attribute labels)
 * plus derived stats computed at the data layer.
 */
export type AdminProductDetail = Omit<ProductWithAllRelations, "variants"> & {
  variants: AdminProductVariant[];
  /** Sum of the stock of the variants that count it. */
  totalStock: number;
  /** False when no variant counts its stock: the product is unlimited, so there is no total to show. */
  hasTrackedStock: boolean;
  /** Variants that do not count their stock, left out of totalStock (meaningful when some others do count it). */
  unlimitedVariantCount: number;
  branchCount: number;
  /** Open branches of the store: "branchCount of storeBranchCount" says how many have stock. */
  storeBranchCount: number;
  lowStockVariantCount: number;
  outOfStockVariantCount: number;
  priceRange: { min: number; max: number };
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
  /** Whether its stock is counted; false = unlimited (see isStockTracked). */
  isStockTracked: boolean;
  isLastVariant: boolean;
  /** Archived ("Eliminar variante" with sales): the page still opens, but its stock can't change. */
  isArchived: boolean;

  // Physical
  weight: number | null;
  weightUnit: string | null;
  width: number | null;
  widthUnit: string | null;
  height: number | null;
  heightUnit: string | null;
  depth: number | null;
  depthUnit: string | null;

  // Digital
  downloadUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  downloadLimit: number | null;

  inventory: {
    branchId: string;
    branchName: string;
    quantity: number;
    lowStockThreshold: number;
    isMain: boolean;
  }[];
  /**
   * Open branches of the store where this variant has no stock row yet. The stock-by-branch section
   * shows them as "no stock loaded", so a product created with stock in one branch does not look as
   * if it had nowhere else to go.
   */
  branchesWithoutStock: { branchId: string; branchName: string; isMain: boolean }[];
  /** Branches where stock and lots don't match — only for products that track expiry (bloque 2). */
  stockGaps: { branchId: string; branchName: string; stock: number; lots: number }[];
  attributeValues: {
    attribute: { name: string; type: AttributeType };
    value: string;
  }[];
  product: {
    id: string;
    name: string;
    description: string | null;
    status: ProductStatus;
    isDigital: boolean;
    trackInventory: boolean;
    allowPromotions: boolean;
    tracksExpiry: boolean;
    storeId: string;
    attributes: {
      id: string;
      name: string;
      values: { id: string; value: string }[];
    }[];
  };
  storeTaxRate: number;
};
