/**
 * Facet Types
 *
 * Types for the storefront's dynamic attribute-filter sidebar. A "facet" is
 * one attribute group (e.g. "Color") plus its available values and the
 * product count each value would yield if selected — computed by
 * aggregation over the current result set, not a hardcoded per-category
 * schema (no Category model exists; see getProductFacetsData).
 */

import type { ProductAttributeFilter } from '@/features/products/types/product.types';

import type { AttributeType, ProductStatus } from '@prisma/client';

export interface ProductFacetValue {
  value: string;
  /** Product count if this value were ALSO selected, given all other active filters (this group's own selection excluded). */
  count: number;
}

export interface ProductFacetGroup {
  definitionId: string;
  name: string;
  type: AttributeType;
  values: ProductFacetValue[];
}

export interface GetProductFacetsParams {
  storeId: string;
  status?: ProductStatus;
  search?: string;
  isDigital?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  attributes?: ProductAttributeFilter[];
}

/** Raw row shape from getProductFacetsData's Phase 1 coverage $queryRaw. */
export interface ProductFacetCoverageRow {
  definition_id: string;
  name: string;
  type: AttributeType;
  product_count: bigint;
}

/** Raw row shape from getProductFacetsData's Phase 2 per-value $queryRaw. */
export interface ProductFacetValueCountRow {
  value: string;
  product_count: bigint;
}
