/**
 * Add a single variant
 *
 * The variants of a product are the product of its options minus the combinations that were left out
 * (`removedCombinations`). Adding "1L / Naranja" when "Naranja" is a new flavor must create that one
 * variant and not one for every size, so the other combinations of the new value are left out too:
 * they can still be added one by one, and they do not appear the next time an option is edited.
 */

import { v4 as uuidv4 } from 'uuid';

import type {
  CreateProductOption,
  CreateProductOptionValue,
} from '@/features/products/types';
import type {
  AddVariantResult,
  AddVariantState,
  VariantSelection,
} from '@/features/products/types/add-variant.types';
import {
  combinationKey,
  generateVariantCombinations,
} from '@/features/products/utils/generate-variant-combinations';


/**
 * @param state - The options, variants and left-out combinations of the form
 * @param selections - One pick per option: an existing value, or a new value to add to it
 * @param trackInventory - What the new variant starts with (see generateVariantCombinations)
 */
export function addVariantCombination(
  state: AddVariantState,
  selections: VariantSelection[],
  trackInventory = true
): AddVariantResult {
  const updatedOptions: CreateProductOption[] = [];
  const pickedValueIds: string[] = [];

  for (const option of state.options) {
    const selection = selections.find((item) => item.optionId === option.id);
    if (!selection) return { ok: false, reason: 'incomplete' };

    let picked: CreateProductOptionValue | undefined;
    let values = option.values;

    if (selection.newValue !== undefined) {
      const text = selection.newValue.trim();
      if (text === '') return { ok: false, reason: 'empty-value' };
      // Typing a value the option already has means that value, not a second one with the same text
      picked = option.values.find((value) => value.value.trim().toLowerCase() === text.toLowerCase());
      if (!picked) {
        picked = { id: uuidv4(), value: text };
        values = [...option.values, picked];
      }
    } else {
      picked = option.values.find((value) => value.id === selection.valueId);
    }

    if (!picked) return { ok: false, reason: 'incomplete' };
    pickedValueIds.push(picked.id);
    updatedOptions.push(values === option.values ? option : { ...option, values });
  }

  const key = combinationKey(pickedValueIds);
  const existingKeys = new Set(state.variants.map((variant) => combinationKey(variant.attributeValueIds)));
  if (existingKeys.has(key)) return { ok: false, reason: 'duplicate' };

  const everyCombination = generateVariantCombinations(updatedOptions, trackInventory);
  const added = everyCombination.find((variant) => combinationKey(variant.attributeValueIds) === key);
  // Unreachable while every option has the picked value, kept so a mistake cannot add a wrong variant
  if (!added) return { ok: false, reason: 'incomplete' };

  // Everything that is not a variant yet, and was not asked for, stays out
  const removed = new Set(state.removedCombinations);
  removed.delete(key);
  for (const variant of everyCombination) {
    const variantKey = combinationKey(variant.attributeValueIds);
    if (variantKey !== key && !existingKeys.has(variantKey)) removed.add(variantKey);
  }

  // Same order as the table of every combination, so the new row lands where it belongs
  const order = new Map(everyCombination.map((variant, index) => [combinationKey(variant.attributeValueIds), index]));
  const variants = [...state.variants, added].sort(
    (a, b) =>
      (order.get(combinationKey(a.attributeValueIds)) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(combinationKey(b.attributeValueIds)) ?? Number.MAX_SAFE_INTEGER)
  );

  return {
    ok: true,
    added,
    state: { options: updatedOptions, variants, removedCombinations: [...removed] },
  };
}
