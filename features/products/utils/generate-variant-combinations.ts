/**
 * Variant Combination Generator
 *
 * Generates all possible variant combinations from product options
 * using a cartesian product algorithm.
 */

import { v4 as uuidv4 } from "uuid";

import type {
  CreateProductOption,
  CreateProductOptionValue,
  CreateProductVariantForm,
} from "@/features/products/types";

/**
 * Generate all possible variant combinations from options
 *
 * Takes an array of product options (e.g., Size with [S, M, L] and Color with [Red, Blue])
 * and generates all possible combinations as variant forms.
 *
 * @param options - Array of product options with their values
 * @param trackInventory - Whether new variants count their stock; false starts them
 *   on "Stock ilimitado" (the product was unlimited, or digital — sales-bajo-restock-untracked.md)
 * @returns Array of variant form objects with combination metadata
 */
export function generateVariantCombinations(
  options: CreateProductOption[],
  trackInventory = true
): CreateProductVariantForm[] {
  if (options.length === 0 || options.some((opt) => opt.values.length === 0)) {
    return [];
  }

  // Get all value combinations using cartesian product
  const valueCombinations = options.reduce<CreateProductOptionValue[][]>(
    (acc, option) => {
      if (acc.length === 0) {
        return option.values.map((v) => [v]);
      }
      const newCombinations: CreateProductOptionValue[][] = [];
      for (const combo of acc) {
        for (const value of option.values) {
          newCombinations.push([...combo, value]);
        }
      }
      return newCombinations;
    },
    []
  );

  // Create variants from combinations
  return valueCombinations.map((combo) => ({
    id: uuidv4(),
    sku: "",
    price: 0,
    stock: trackInventory ? 0 : null,
    totalStock: null,
    attributeValueIds: combo.map((v) => v.id),
    attributeCombination: combo.map((v) => v.value).join(" / "),
    trackInventory,
    // Physical/digital data is set later, per variant, on the variant detail page.
    physical: null,
    digital: null,
    initialBatch: null,
  }));
}

/**
 * Order-independent identity for a combination, used to match regenerated
 * combos against existing ones, and to match server-created variants back to
 * their form-local counterpart after submit (see create-product-form-content.tsx).
 */
export function combinationKey(attributeValueIds: string[]): string {
  return [...attributeValueIds].sort().join("|");
}

/**
 * Regenerates variant combinations from the current options, carrying over
 * sku/price/stock/physical/digital from existing variants whose combination
 * (same set of attribute value ids) still exists. New combinations get fresh
 * defaults; combinations that no longer exist are dropped.
 *
 * Used for live auto-generation as the user edits options/values, so typing
 * doesn't wipe out price/stock already entered for other rows.
 *
 * @param options - Array of product options with their values
 * @param existingVariants - The variant list before this regeneration
 * @param trackInventory - What new combinations start with (see generateVariantCombinations);
 *   existing ones keep their own
 * @param removedKeys - `combinationKey`s of the combinations that are not variants (deleted ones, or
 *   left out when a single variant was added): they are not generated again
 * @returns Array of variant form objects, preserving data where possible
 */
export function mergeVariantCombinations(
  options: CreateProductOption[],
  existingVariants: CreateProductVariantForm[],
  trackInventory = true,
  removedKeys: readonly string[] = []
): CreateProductVariantForm[] {
  const removed = new Set(removedKeys);
  const fresh = generateVariantCombinations(options, trackInventory).filter(
    (variant) => !removed.has(combinationKey(variant.attributeValueIds))
  );
  const existingByKey = new Map(
    existingVariants.map((v) => [combinationKey(v.attributeValueIds), v])
  );

  return fresh.map((variant) => {
    const existing = existingByKey.get(combinationKey(variant.attributeValueIds));
    return existing
      ? {
        ...variant,
        id: existing.id,
        sku: existing.sku,
        price: existing.price,
        stock: existing.stock,
        totalStock: existing.totalStock,
        trackInventory: existing.trackInventory,
        physical: existing.physical,
        digital: existing.digital,
        initialBatch: existing.initialBatch,
      }
      : variant;
  });
}

/**
 * The `combinationKey`s of the combinations of the options that no variant has. A product opened for
 * editing starts with this as its `removedCombinations`: its variants may be only some of the product
 * of its options (one added on its own, or one deleted), and the rest must not appear on the first edit.
 */
export function findMissingCombinationKeys(
  options: CreateProductOption[],
  variants: CreateProductVariantForm[]
): string[] {
  const have = new Set(variants.map((variant) => combinationKey(variant.attributeValueIds)));
  return generateVariantCombinations(options)
    .map((variant) => combinationKey(variant.attributeValueIds))
    .filter((key) => !have.has(key));
}
