/**
 * True when deleting this variant should delete the whole product instead of
 * just the variant — i.e. it's the last variant and the product has no
 * attributes (already "simple", nothing to convert to). Shared by
 * variant-card-row.tsx and variant-detail-actions-card.tsx so the two
 * "Eliminar" entry points can't diverge on this decision again.
 */
export function isSimpleProductVariant(isLastVariant: boolean, attributeValues: unknown[]): boolean {
  return isLastVariant && attributeValues.length === 0;
}
