/**
 * AddVariantDialog Tests
 *
 * Add a single variant: one select per option, a preview of the variant that would be created, and a
 * button that stays off until every option has a value. Picking values from the selects is covered in the
 * browser; the logic they feed (`addVariantCombination`) has its own tests.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { AddVariantDialog } from '@/features/products/components/create-form/add-variant-dialog';
import type { AddVariantState } from '@/features/products/types/add-variant.types';
import { generateVariantCombinations } from '@/features/products/utils/generate-variant-combinations';

afterEach(cleanup);

const options = [
  { id: 'o-litros', name: 'Litros', type: 'TEXT' as const, values: [{ id: 'l-1', value: '1L' }, { id: 'l-2', value: '2L' }] },
  { id: 'o-sabor', name: 'Sabor', type: 'TEXT' as const, values: [{ id: 's-cola', value: 'Cola' }, { id: 's-lima', value: 'Lima' }] },
];
const state: AddVariantState = { options, variants: generateVariantCombinations(options), removedCombinations: [] };

function renderDialog(onConfirm = mock(() => {})) {
  render(<AddVariantDialog open onOpenChange={() => {}} state={state} trackInventory onConfirm={onConfirm} />);
  return onConfirm;
}

describe('AddVariantDialog', () => {
  it('asks for a value of each option and explains the "other value" choice', () => {
    renderDialog();

    expect(screen.getByText('Nueva variante')).toBeDefined();
    expect(screen.getByText(/Elegí un valor de cada opción/)).toBeDefined();
    expect(screen.getByText('Litros')).toBeDefined();
    expect(screen.getByText('Sabor')).toBeDefined();
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('keeps the add button off until every option has a value', () => {
    const onConfirm = renderDialog();
    const add = screen.getByRole('button', { name: 'Agregar variante' }) as HTMLButtonElement;

    expect(add.disabled).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
