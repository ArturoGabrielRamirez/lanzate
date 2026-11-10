/**
 * Single-variant add and the left-out combinations
 *
 * The variants of a product are the product of its options minus `removedCombinations`. These tests
 * cover that a deleted combination does not come back when an option is edited, that one variant can be
 * added on its own (also with a value that is not in its option yet), and that a product opened for
 * editing starts with the combinations it does not have as left out.
 */

import { describe, it, expect } from 'bun:test';

import type { CreateProductOption, CreateProductVariantForm } from '@/features/products/types';
import { addVariantCombination } from '@/features/products/utils/add-variant-combination';
import {
  combinationKey,
  findMissingCombinationKeys,
  generateVariantCombinations,
  mergeVariantCombinations,
} from '@/features/products/utils/generate-variant-combinations';

const litros: CreateProductOption = {
  id: 'o-litros',
  name: 'Litros',
  type: 'TEXT',
  values: [
    { id: 'l-500', value: '500ml' },
    { id: 'l-1', value: '1L' },
  ],
};
const sabor: CreateProductOption = {
  id: 'o-sabor',
  name: 'Sabor',
  type: 'TEXT',
  values: [
    { id: 's-cola', value: 'Cola' },
    { id: 's-lima', value: 'Lima' },
  ],
};
const options = [litros, sabor];

const keyOf = (...ids: string[]) => combinationKey(ids);
const labels = (variants: CreateProductVariantForm[]) => variants.map((v) => v.attributeCombination);

describe('mergeVariantCombinations with left-out combinations', () => {
  it('does not generate again a combination that was left out', () => {
    const all = generateVariantCombinations(options);
    const removed = [keyOf('l-1', 's-lima')];

    const merged = mergeVariantCombinations(options, all.filter((v) => v.attributeCombination !== '1L / Lima'), true, removed);

    expect(labels(merged)).toEqual(['500ml / Cola', '500ml / Lima', '1L / Cola']);
  });

  it('still brings back everything when nothing was left out (the old behaviour)', () => {
    const all = generateVariantCombinations(options);

    expect(mergeVariantCombinations(options, all.slice(0, 3))).toHaveLength(4);
  });

  it('creates the new combinations of a value that is added to an option, minus the left-out ones', () => {
    const all = generateVariantCombinations(options);
    const withNewSize: CreateProductOption[] = [
      { ...litros, values: [...litros.values, { id: 'l-2', value: '2L' }] },
      sabor,
    ];

    const merged = mergeVariantCombinations(withNewSize, all, true, [keyOf('l-2', 's-lima')]);

    expect(labels(merged)).toEqual(['500ml / Cola', '500ml / Lima', '1L / Cola', '1L / Lima', '2L / Cola']);
  });
});

describe('findMissingCombinationKeys', () => {
  it('is empty when the variants are every combination', () => {
    expect(findMissingCombinationKeys(options, generateVariantCombinations(options))).toEqual([]);
  });

  it('lists the combinations that no variant has', () => {
    const some = generateVariantCombinations(options).filter((v) => v.attributeCombination !== '500ml / Lima');

    expect(findMissingCombinationKeys(options, some)).toEqual([keyOf('l-500', 's-lima')]);
  });
});

describe('addVariantCombination', () => {
  const fullState = () => ({ options, variants: generateVariantCombinations(options), removedCombinations: [] as string[] });

  it('adds back a combination that had been deleted, and it stops being left out', () => {
    const state = {
      options,
      variants: generateVariantCombinations(options).filter((v) => v.attributeCombination !== '1L / Lima'),
      removedCombinations: [keyOf('l-1', 's-lima')],
    };

    const result = addVariantCombination(state, [
      { optionId: 'o-litros', valueId: 'l-1' },
      { optionId: 'o-sabor', valueId: 's-lima' },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(labels(result.state.variants)).toEqual(['500ml / Cola', '500ml / Lima', '1L / Cola', '1L / Lima']);
    expect(result.state.removedCombinations).toEqual([]);
    expect(result.added.price).toBe(0);
  });

  it('adds one variant with a new value and leaves out the other combinations of that value', () => {
    const result = addVariantCombination(fullState(), [
      { optionId: 'o-litros', valueId: 'l-1' },
      { optionId: 'o-sabor', newValue: ' Naranja ' },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // The value goes to its option, with the text trimmed
    const flavors = result.state.options.find((o) => o.id === 'o-sabor')!.values;
    expect(flavors.map((v) => v.value)).toEqual(['Cola', 'Lima', 'Naranja']);
    // Only "1L / Naranja" is new: 500ml / Naranja stays out
    expect(labels(result.state.variants)).toEqual(['500ml / Cola', '500ml / Lima', '1L / Cola', '1L / Lima', '1L / Naranja']);
    const naranja = flavors[2].id;
    expect(result.state.removedCombinations).toEqual([keyOf('l-500', naranja)]);
  });

  it('what was left out does not come back when the option is edited afterwards', () => {
    const result = addVariantCombination(fullState(), [
      { optionId: 'o-litros', valueId: 'l-1' },
      { optionId: 'o-sabor', newValue: 'Naranja' },
    ]);
    if (!result.ok) throw new Error('expected ok');

    const merged = mergeVariantCombinations(result.state.options, result.state.variants, true, result.state.removedCombinations);

    expect(labels(merged)).toEqual(labels(result.state.variants));
    expect(merged.map((v) => v.id)).toEqual(result.state.variants.map((v) => v.id));
  });

  it('uses the existing value when the typed one only differs in capitalization', () => {
    const state = {
      options,
      variants: generateVariantCombinations(options).filter((v) => v.attributeCombination !== '1L / Cola'),
      removedCombinations: [keyOf('l-1', 's-cola')],
    };

    const result = addVariantCombination(state, [
      { optionId: 'o-litros', valueId: 'l-1' },
      { optionId: 'o-sabor', newValue: 'cola' },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.options[1].values).toHaveLength(2);
    expect(labels(result.state.variants)).toContain('1L / Cola');
  });

  it('refuses a combination that is already a variant', () => {
    const result = addVariantCombination(fullState(), [
      { optionId: 'o-litros', valueId: 'l-1' },
      { optionId: 'o-sabor', newValue: 'cola' },
    ]);

    expect(result).toEqual({ ok: false, reason: 'duplicate' });
  });

  it('refuses when an option has no pick, or the pick is not in the option', () => {
    expect(addVariantCombination(fullState(), [{ optionId: 'o-litros', valueId: 'l-1' }])).toEqual({ ok: false, reason: 'incomplete' });
    expect(
      addVariantCombination(fullState(), [
        { optionId: 'o-litros', valueId: 'l-1' },
        { optionId: 'o-sabor', valueId: 'nope' },
      ])
    ).toEqual({ ok: false, reason: 'incomplete' });
  });

  it('refuses an empty new value', () => {
    expect(
      addVariantCombination(fullState(), [
        { optionId: 'o-litros', valueId: 'l-1' },
        { optionId: 'o-sabor', newValue: '   ' },
      ])
    ).toEqual({ ok: false, reason: 'empty-value' });
  });

  it('starts the new variant on unlimited stock when asked to', () => {
    const state = { options, variants: [], removedCombinations: [] as string[] };

    const result = addVariantCombination(
      state,
      [
        { optionId: 'o-litros', valueId: 'l-1' },
        { optionId: 'o-sabor', valueId: 's-cola' },
      ],
      false
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.added.trackInventory).toBe(false);
    expect(result.added.stock).toBeNull();
  });
});
