import { Prisma } from '@prisma/client';

import type { ProductAttributeFilter } from '@/features/products/types/product.types';

/**
 * Builds variant-level conditions for attribute-facet filters: OR across
 * each group's selected values, AND across groups on the same variant.
 */
export function buildVariantAttributeWhere(
  attributes: ProductAttributeFilter[] | undefined,
  excludeDefinitionId?: string
): Prisma.ProductVariantWhereInput | undefined {
  if (!attributes || attributes.length === 0) return undefined;

  const active = attributes.filter(
    (filter) => filter.definitionId !== excludeDefinitionId && filter.values.length > 0
  );
  if (active.length === 0) return undefined;

  return {
    AND: active.map((filter) => ({
      attributeValues: {
        some: {
          attributeValue: {
            value: { in: filter.values },
            attribute: { definitionId: filter.definitionId },
          },
        },
      },
    })),
  };
}

/**
 * Builds the product-level clauses for attribute filters. All selected
 * groups must match the same non-deleted variant.
 *
 * `excludeDefinitionId` drops a single group's own selection — used by the
 * facet aggregation (get-product-facets.data.ts) to compute a group's value
 * counts against "all other active filters", so picking a value in that
 * group never zeroes out its own sibling values.
 */
export function buildAttributeWhereClauses(
  attributes: ProductAttributeFilter[] | undefined,
  excludeDefinitionId?: string
): Prisma.ProductWhereInput['AND'] {
  const variantWhere = buildVariantAttributeWhere(attributes, excludeDefinitionId);
  if (!variantWhere) return undefined;

  return [{
    variants: {
      some: {
        deletedAt: null,
        ...variantWhere,
      },
    },
  }];
}

/**
 * Builds SQL predicates matching the Prisma variant filter for facet
 * aggregation. Each predicate is correlated to the same `pv` row so facet
 * coverage and counts only consider variants satisfying every active group.
 */
export function buildVariantAttributeSqlConditions(
  attributes: ProductAttributeFilter[] | undefined,
  excludeDefinitionId?: string
): Prisma.Sql | undefined {
  if (!attributes || attributes.length === 0) return undefined;

  const active = attributes.filter(
    (filter) => filter.definitionId !== excludeDefinitionId && filter.values.length > 0
  );
  if (active.length === 0) return undefined;

  return Prisma.join(
    active.map(
      (filter) => Prisma.sql`
        EXISTS (
          SELECT 1
          FROM variant_attribute_values filter_vav
          JOIN product_attribute_values filter_pav
            ON filter_pav.id = filter_vav.attribute_value_id
          JOIN product_attributes filter_pa
            ON filter_pa.id = filter_pav.attribute_id
          WHERE filter_vav.variant_id = pv.id
            AND filter_pa.definition_id = ${filter.definitionId}
            AND filter_pav.value IN (${Prisma.join(filter.values)})
        )
      `
    ),
    ' AND '
  );
}
