/**
 * Builds a human-readable variant label from its attribute values (e.g. "Rojo / XL").
 * Falls back to the SKU for simple products whose default variant has no attributes.
 */
export function getVariantDisplayLabel(variant: {
  sku: string;
  attributeValues: { value: string; attribute: { name: string } }[];
}): string {
  if (variant.attributeValues.length === 0) return variant.sku;
  return variant.attributeValues.map((av) => av.value).join(' / ');
}
