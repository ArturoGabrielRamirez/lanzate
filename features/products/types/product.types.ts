/**
 * Product Types
 *
 * Type definitions for product data layer functions.
 * Uses Prisma types directly for consistency and type safety.
 */

import type { CropCoords } from '@/features/global/types/media.types';
import type {
  ProductBasicInfoInput,
} from '@/features/products/schemas/index';


import type {
  Product,
  ProductVariant,
  ProductImage,
  DigitalProduct,
  PhysicalProduct,
  ProductAttribute,
  ProductAttributeValue,
  ProductStatus,
  AttributeType,
  ProductReview,
} from '@prisma/client';

// Narrow, not the full Prisma `VariantAttributeValue` row — this is all
// create-full-product.data.ts selects and all consumers need.
type VariantAttributeValueIdOnly = { attributeValueId: string };

/**
 * Input types for data operations
 */

export interface CreateProductInput {
  basicInfo: ProductBasicInfoInput;
  storeId: string;
}

// Use Partial of ProductBasicInfoInput for update operations
export type UpdateProductInput = Partial<ProductBasicInfoInput>;

/** One active facet selection: OR across `values`, scoped to a single StoreAttributeDefinition. */
export interface ProductAttributeFilter {
  definitionId: string;
  values: string[];
}

export interface GetProductsFilters {
  storeId: string;
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ProductStatus;
  isDigital?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock';
  sortOrder?: 'asc' | 'desc';
  /** When provided, totalStock reflects only this branch's inventory instead of the global sum. */
  branchId?: string;
  /** AND across groups, OR within a group's values, all matched on the same non-deleted variant. */
  attributes?: ProductAttributeFilter[];
}

/**
 * Paginated response types
 */

/**
 * Serialized ProductVariant with Decimal fields converted to number for Client Component compatibility.
 */
export type SerializedProductVariant = Omit<ProductVariant, 'price' | 'promotionalPrice' | 'cost'> & {
  price: number;
  promotionalPrice: number | null;
  cost: number | null;
  totalStock: number;
  /**
   * branchDeletedAt is carried through (not filtered) so that downstream
   * consumers needing "active branches only" semantics (e.g. the storefront
   * out-of-stock indicator) can exclude archived branches without changing
   * totalStock's existing all-branches semantics here.
   */
  /**
   * `branchId` and `lowStockThreshold` are what the admin list needs to adjust the stock from its
   * row; they are optional so the storefront, which builds these rows by hand, does not have to
   * carry them.
   */
  inventory: { branchId?: string; branchName: string; quantity: number; lowStockThreshold?: number; branchDeletedAt: Date | null }[];
  attributeValues?: {
    value: string;
    attribute: {
      name: string;
      type: AttributeType;
    };
  }[];
};

/**
 * Product shape for list views (admin/storefront)
 */
export type ProductListItem = Product & {
  images: ProductImage[];
  variants: SerializedProductVariant[];
  hasActiveCampaign: boolean;
};

export interface PaginatedProducts {
  data: ProductListItem[];
  total: number;
  /** Total products for the store ignoring filters (used for quota checks) */
  totalAll: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Service layer input types
 * These are used by service functions to create complete products
 */

export interface AttributeValueInput {
  id: string;
  value: string;
}

export interface AttributeInput {
  name: string;
  type: AttributeType;
  values: AttributeValueInput[];
}

export interface VariantInput {
  /** Real DB id when editing an existing variant — absent for newly-added ones. Used to match against the existing row on update (preferred over sku, which the merchant can edit). */
  id?: string;
  sku: string;
  price: number;
  cost?: number;
  attributeValueIds?: string[];
  barcode?: string;
  /** Ignored when the product tracks expiry: its stock comes only from `initialBatch` (A9). */
  initialStock?: number;
  trackInventory?: boolean;
  /**
   * First lote of a product that tracks expiry, created with the product in
   * the same transaction (A9): the variant's stock is this lote, at its branch.
   */
  initialBatch?: InitialBatchInput;

  // Physical (per-variant; omitted for digital products or variants without data yet)
  weight?: number;
  weightUnit?: string;
  width?: number;
  widthUnit?: string;
  height?: number;
  heightUnit?: string;
  depth?: number;
  depthUnit?: string;

  // Digital (per-variant; omitted for physical products or variants without data yet)
  downloadUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  expirationDate?: Date;
  downloadLimit?: number;
}

export interface InitialBatchInput {
  branchId: string;
  quantity: number;
  expiryDate: Date;
  batchCode?: string | null;
}

export interface ImageInput {
  url: string;
  altText?: string;
  position: number;
  isPrimary: boolean;
  /** Non-destructive crop coordinates (0.0–1.0 fractions). Null clears existing crop. */
  cropCoords?: CropCoords | null;
}

export interface DigitalProductInput {
  downloadUrl: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  expirationDate?: Date;
  downloadLimit?: number;
}

export interface PhysicalProductInput {
  weight?: number;
  weightUnit?: string;
  width?: number;
  widthUnit?: string;
  height?: number;
  heightUnit?: string;
  depth?: number;
  depthUnit?: string;
}

export interface InventoryInput {
  variantSku: string;
  branchId: string;
  quantity: number;
  lowStockThreshold?: number;
}

export interface UpdateInventoryInput {
  variantId: string;
  branchId: string;
  quantity: number;
  lowStockThreshold: number;
  expectedUpdatedAt?: Date;
}

export interface CreateFullProductInput {
  basicInfo: ProductBasicInfoInput;
  storeId: string;
  /** Branch that receives the variants' `initialStock` (products without expiry). Absent = the main branch. */
  initialStockBranchId?: string;
  attributes?: AttributeInput[];
  variants?: VariantInput[];
  images?: ImageInput[];
  digitalProduct?: DigitalProductInput;
  physicalProduct?: PhysicalProductInput;
  inventory?: InventoryInput[];
}

export interface UpdateFullProductInput {
  basicInfo?: Partial<ProductBasicInfoInput>;
  attributes?: AttributeInput[];
  variants?: VariantInput[];
  /** Ids of the variants that stay as they are: a variant missing from `variants` is archived, so the ones not sent are named here. */
  keptVariantIds?: string[];
  images?: ImageInput[];
  digitalProduct?: DigitalProductInput;
  physicalProduct?: PhysicalProductInput;
  inventory?: InventoryInput[];
}

/**
 * Extended types with relationships
 * Using Prisma types directly with includes
 */

export type ProductWithAllRelations = Product & {
  variants: (ProductVariant & { attributeValues: VariantAttributeValueIdOnly[] })[];
  images: ProductImage[];
  digitalProduct: DigitalProduct | null;
  physicalProduct: PhysicalProduct | null;
  attributes: (ProductAttribute & {
    values: ProductAttributeValue[];
  })[];
  _count: {
    variants: number;
    images: number;
    reviews: number;
  };
};

/**
 * Product List Search Params Type
 *
 * Type for nuqs parsers used in ProductListContainer
 */
export interface ProductListSearchParams {
  search: string;
  status: ProductStatus | null;
  sort: 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock';
  page: number;
  pageSize: number;
}

/**
 * Product List Filters Type
 *
 * Type for filter state in ProductListContainer
 */
export interface ProductListFilters {
  search: string;
  status: ProductStatus | null;
  sort: 'name' | 'createdAt' | 'updatedAt' | 'price' | 'stock';
}

/**
 * Product Bulk Actions Type
 *
 * Type for bulk action operations
 */
export type ProductBulkAction = 'delete' | 'archive' | 'activate' | 'draft';

/**
 * Bulk Product Operation
 *
 * Discriminated union for bulk operations on multiple products.
 * Used in the bulk-update-products action.
 */
export type BulkProductOperation =
  | { type: 'delete' }
  | { type: 'archive' }
  | { type: 'activate' }
  | { type: 'draft' }
  | { type: 'status'; status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED' };

/**
 * Inventory Types
 */

export type InventoryStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface InventoryStatusResponse {
  status: InventoryStatus;
  quantity: number;
  lowStockThreshold: number;
}

/**
 * Review Types
 */

export interface CreateReviewInput {
  productId: string;
  orderItemId: string;
  rating: number;
  title: string;
  body?: string;
}

export interface CreateReviewDataInput extends CreateReviewInput {
  userId: string;
  orderId: string;
}

/**
 * Review with user relation
 */
export type ProductReviewWithUser = ProductReview & {
  user: {
    username: string;
    isAnonymized: boolean;
  };
};

export interface PaginatedReviews {
  reviews: ProductReviewWithUser[];
  total: number;
  averageRating: number;
  page: number;
  limit: number;
}

/**
 * Bundle Types
 */

export interface CreateBundleInput {
  storeId: string;
  name: string;
  description?: string;
  price: number;
  isActive: boolean;
  items: {
    productId: string;
    variantId?: string;
    quantity: number;
  }[];
}

export interface CreateBundleDataInput extends CreateBundleInput {
  storeId: string;
}

export interface UpdateBundleInput extends CreateBundleInput {
  id: string;
}

/**
 * Digital Product Types
 */

export interface GetDownloadUrlInput {
  productId: string;
  orderItemId: string;
}

export interface DownloadUrlResponse {
  downloadUrl: string;
  fileName: string;
  fileSize: number;
  downloadsRemaining?: number;
}

export interface DeleteVariantResult {
  convertedToSimple: boolean;
  archived?: boolean;
}

/**
 * Re-export Prisma types for convenience
 */
export type {
  Product,
  ProductVariant,
  ProductImage,
  DigitalProduct,
  PhysicalProduct,
  ProductAttribute,
  ProductAttributeValue,
  ProductStatus,
  AttributeType,
  ProductReview,
};
