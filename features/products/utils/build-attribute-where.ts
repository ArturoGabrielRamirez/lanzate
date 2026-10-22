import type { ProductAttributeFilter } from '@/features/products/types/product.types';

import type { Prisma } from '@prisma/client';

/**
 * Builds the `AND` clauses for the storefront's attribute-facet filters: OR
 * across each group's selected values, AND across groups, matched against
 * ANY of the product's non-deleted variants (so "Color: Rojo" and "Talle: M"
 * can be satisfied by two different variants of the same product).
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
  if (!attributes || attributes.length === 0) return undefined;

  const active = attributes.filter((f) => f.definitionId !== excludeDefinitionId);
  if (active.length === 0) return undefined;

  return active.map((filter) => ({
    variants: {
      some: {
        deletedAt: null,
        attributeValues: {
          some: {
            attributeValue: {
              value: { in: filter.values },
              attribute: { definitionId: filter.definitionId },
            },
          },
        },
      },
    },
  }));
}
