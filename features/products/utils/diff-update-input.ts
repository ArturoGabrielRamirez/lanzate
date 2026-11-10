import type { UpdateFullProductInput, VariantInput } from '@/features/products/types/product.types';

/**
 * Same value, compared by content. Both sides come out of the same mapper, so their keys are in the
 * same order and the JSON text is a faithful fingerprint. A false "changed" only sends more, never less.
 */
function isSame(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Keeps from `current` only what is different from `initial`, which is what the form held when it
 * opened. Saving the form used to send everything it had, so a form left open could put back an
 * older price or name that somebody had changed in the meantime (the last save won). Now what was
 * not touched is not sent, so it cannot be overwritten.
 *
 * - `basicInfo`: field by field.
 * - attributes, images, physical and digital data: all or nothing.
 * - variants: the ones that changed or are new go in full; the ones that did not change are named
 *   in `keptVariantIds`, because a variant missing from the list is archived by the save.
 *   When the attributes changed every variant goes in full, as the save rebuilds their links.
 *
 * An empty result means there is nothing to save.
 */
export function diffUpdateInput(
  initial: UpdateFullProductInput,
  current: UpdateFullProductInput,
): UpdateFullProductInput {
  const result: UpdateFullProductInput = {};

  const changedBasicInfo = Object.fromEntries(
    Object.entries(current.basicInfo ?? {}).filter(
      ([key, value]) => value !== undefined && !isSame(value, (initial.basicInfo as Record<string, unknown> | undefined)?.[key]),
    ),
  );
  if (Object.keys(changedBasicInfo).length > 0) result.basicInfo = changedBasicInfo;

  const attributesChanged = !isSame(initial.attributes, current.attributes);
  if (attributesChanged) result.attributes = current.attributes;

  if (current.images && !isSame(initial.images, current.images)) result.images = current.images;
  if (current.physicalProduct && !isSame(initial.physicalProduct, current.physicalProduct)) {
    result.physicalProduct = current.physicalProduct;
  }
  if (current.digitalProduct && !isSame(initial.digitalProduct, current.digitalProduct)) {
    result.digitalProduct = current.digitalProduct;
  }

  const variants = diffVariants(initial.variants ?? [], current.variants ?? [], attributesChanged);
  if (variants) {
    result.variants = variants.changed;
    if (variants.keptIds.length > 0) result.keptVariantIds = variants.keptIds;
    // The branch only matters while a variant is sent with stock to load; it is not a field of its own
    if (current.initialStockBranchId && variants.changed.some((variant) => variant.initialStock != null)) {
      result.initialStockBranchId = current.initialStockBranchId;
    }
  }

  return result;
}

function diffVariants(
  initial: VariantInput[],
  current: VariantInput[],
  sendAll: boolean,
): { changed: VariantInput[]; keptIds: string[] } | null {
  const initialById = new Map(initial.filter((v) => v.id).map((v) => [v.id as string, v]));

  const changed: VariantInput[] = [];
  const keptIds: string[] = [];
  for (const variant of current) {
    const before = variant.id ? initialById.get(variant.id) : undefined;
    if (!sendAll && before && isSame(before, variant)) keptIds.push(before.id as string);
    else changed.push(variant);
  }

  const removed = initial.length - keptIds.length - changed.filter((v) => v.id && initialById.has(v.id)).length;
  if (changed.length === 0 && removed === 0) return null;

  return { changed, keptIds };
}
