/**
 * Get Product Facets Data Function
 *
 * Computes the storefront's dynamic attribute-filter sidebar: which
 * attribute groups qualify as facets for the *current* filtered result set
 * (coverage threshold — see FACET_MIN_COVERAGE), and each qualifying
 * group's value counts, narrowed against every active filter except the
 * group's own selection (so picking "Rojo" never zeroes out "Azul" in the
 * same Color group).
 *
 * No Category model exists in this schema and none is introduced here —
 * facets are derived purely from aggregation, which is also why a
 * low-coverage attribute (e.g. "RAM" while browsing mostly clothing)
 * naturally disappears until the result set narrows enough for it to clear
 * the threshold. See prisma/schema.prisma's StoreAttributeDefinition for the
 * canonical-attribute-identity foundation this aggregation relies on.
 */

import { Prisma } from '@prisma/client';

import {
  FACET_MAX_GROUPS,
  FACET_MIN_COVERAGE,
} from '@/features/products/constants/facet.constants';
import type {
  GetProductFacetsParams,
  ProductFacetCoverageRow,
  ProductFacetGroup,
  ProductFacetValueCountRow,
} from '@/features/products/types/facet.types';
import { buildVariantAttributeSqlConditions } from '@/features/products/utils/build-attribute-where';
import { buildBaseProductWhere } from '@/features/products/utils/build-product-where';
import { prisma } from '@/lib/prisma';

export async function getProductFacetsData(
  params: GetProductFacetsParams
): Promise<ProductFacetGroup[]> {
  // Phase 1 — candidate groups + coverage, scoped to every active filter
  // (including the caller's current attribute selections).
  const where = buildBaseProductWhere(params);
  const matchingProducts = await prisma.product.findMany({ where, select: { id: true } });
  const ids = matchingProducts.map((p) => p.id);
  const filteredTotal = ids.length;
  const selectedVariantConditions = buildVariantAttributeSqlConditions(params.attributes);

  if (filteredTotal === 0) return [];

  const coverageRows = await prisma.$queryRaw<ProductFacetCoverageRow[]>(Prisma.sql`
    SELECT sad.id AS definition_id, sad.name AS name, sad.type AS type,
           COUNT(DISTINCT pv.product_id) AS product_count
    FROM product_variants pv
    JOIN variant_attribute_values vav ON vav.variant_id = pv.id
    JOIN product_attribute_values pav ON pav.id = vav.attribute_value_id
    JOIN product_attributes pa ON pa.id = pav.attribute_id
    JOIN store_attribute_definitions sad ON sad.id = pa.definition_id
    WHERE pv.product_id = ANY(${ids}::text[]) AND pv.deleted_at IS NULL
      ${selectedVariantConditions ? Prisma.sql`AND ${selectedVariantConditions}` : Prisma.empty}
    GROUP BY sad.id, sad.name, sad.type
  `);

  const qualifyingGroups = coverageRows
    .filter((row) => Number(row.product_count) / filteredTotal >= FACET_MIN_COVERAGE)
    .sort((a, b) => Number(b.product_count) - Number(a.product_count))
    .slice(0, FACET_MAX_GROUPS);

  if (qualifyingGroups.length === 0) return [];

  // Phase 2 — per-group value counts (progressive narrowing), in parallel.
  const groups = await Promise.all(
    qualifyingGroups.map(async (group): Promise<ProductFacetGroup> => {
      const whereExcludingGroup = buildBaseProductWhere(params, group.definition_id);
      const variantConditionsExcludingGroup = buildVariantAttributeSqlConditions(
        params.attributes,
        group.definition_id
      );
      const idsExcludingGroup = (
        await prisma.product.findMany({ where: whereExcludingGroup, select: { id: true } })
      ).map((p) => p.id);

      if (idsExcludingGroup.length === 0) {
        return { definitionId: group.definition_id, name: group.name, type: group.type, values: [] };
      }

      const valueRows = await prisma.$queryRaw<ProductFacetValueCountRow[]>(Prisma.sql`
        SELECT pav.value AS value, COUNT(DISTINCT pv.product_id) AS product_count
        FROM product_variants pv
        JOIN variant_attribute_values vav ON vav.variant_id = pv.id
        JOIN product_attribute_values pav ON pav.id = vav.attribute_value_id
        JOIN product_attributes pa ON pa.id = pav.attribute_id
        WHERE pv.product_id = ANY(${idsExcludingGroup}::text[])
          AND pv.deleted_at IS NULL
          AND pa.definition_id = ${group.definition_id}
          ${variantConditionsExcludingGroup ? Prisma.sql`AND ${variantConditionsExcludingGroup}` : Prisma.empty}
        GROUP BY pav.value
        ORDER BY pav.value ASC
      `);

      return {
        definitionId: group.definition_id,
        name: group.name,
        type: group.type,
        values: valueRows.map((row) => ({ value: row.value, count: Number(row.product_count) })),
      };
    })
  );

  return groups;
}
