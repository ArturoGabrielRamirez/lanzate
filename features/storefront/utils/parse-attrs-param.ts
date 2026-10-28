import type { ProductAttributeFilter } from '@/features/products/types/product.types';

/**
 * Runtime guard for the `attrs` query param's decoded JSON — shared by the
 * server-side parse below and the client nuqs parser in
 * storefront-product-list-container.tsx, so both sides agree on what a
 * valid payload looks like.
 */
export function isAttributeFilterArray(value: unknown): value is ProductAttributeFilter[] {
  return (
    Array.isArray(value) &&
    value.every(
      (group) =>
        typeof group?.definitionId === 'string' &&
        Array.isArray(group?.values) &&
        group.values.every((v: unknown) => typeof v === 'string')
    )
  );
}

/**
 * Parses the raw `attrs` search param (a JSON-encoded ProductAttributeFilter[])
 * read server-side in app/[locale]/s/[subdomain]/products/page.tsx. Falls
 * back to an empty array on anything malformed/tampered, rather than
 * throwing — a bad URL should degrade to "no filters", not a 500.
 */
export function parseAttrsParam(raw: string | undefined): ProductAttributeFilter[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return isAttributeFilterArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
