import type { ProductAttributeFilter } from '@/features/products/types/product.types';
import { buildAttributeWhereClauses } from '@/features/products/utils/build-attribute-where';

import type { Prisma, ProductStatus } from '@prisma/client';

export interface BaseProductWhereParams {
  storeId: string;
  status?: ProductStatus;
  search?: string;
  isDigital?: boolean;
  isFeatured?: boolean;
  isNew?: boolean;
  attributes?: ProductAttributeFilter[];
}

/**
 * Builds the product listing `where` shared by getProductsData (the real
 * listing) and getProductFacetsData (facet aggregation) — kept in one place
 * so the two can never silently drift apart on what counts as "matching".
 *
 * `excludeDefinitionId` is forwarded to buildAttributeWhereClauses so a
 * facet group's own selection can be excluded when computing its own value
 * counts (progressive narrowing).
 */
export function buildBaseProductWhere(
  params: BaseProductWhereParams,
  excludeDefinitionId?: string
): Prisma.ProductWhereInput {
  // A deleted product ("Eliminar producto" with sales) never shows, not even
  // under the "Archivados" filter (sales-bajo-archived-variant-stock.md)
  const where: Prisma.ProductWhereInput = { storeId: params.storeId, deletedAt: null };

  // No explicit status filter = default listing, which excludes ARCHIVED —
  // see getProductsData for the full rationale.
  if (params.status) {
    where.status = params.status;
  } else {
    where.status = { not: 'ARCHIVED' };
  }
  if (params.isDigital !== undefined) where.isDigital = params.isDigital;
  if (params.isFeatured !== undefined) where.isFeatured = params.isFeatured;
  if (params.isNew !== undefined) where.isNew = params.isNew;

  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
      { slug: { contains: params.search, mode: 'insensitive' } },
      { variants: { some: { sku: { contains: params.search, mode: 'insensitive' }, deletedAt: null } } },
      { variants: { some: { barcode: { contains: params.search, mode: 'insensitive' }, deletedAt: null } } },
    ];
  }

  const attributeAnd = buildAttributeWhereClauses(params.attributes, excludeDefinitionId);
  if (attributeAnd) {
    where.AND = attributeAnd;
  }

  return where;
}
