import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';

/**
 * Builds a human-readable variant label from its attribute values (e.g. "Rojo / XL").
 * Falls back to the SKU for simple products whose default variant has no attributes.
 */
export function getVariantDisplayLabel(variant: {
  sku: string;
  /** Original SKU of an archived variant (variantDisplaySku). */
  deletedSku?: string | null;
  attributeValues: { value: string; attribute: { name: string } }[];
}): string {
  if (variant.attributeValues.length === 0) return variantDisplaySku(variant);
  return variant.attributeValues.map((av) => av.value).join(' / ');
}
