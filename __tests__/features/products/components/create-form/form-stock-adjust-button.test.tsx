/**
 * FormStockAdjustButton Tests
 *
 * The pencil inside the stock field of the edit form: the stock of a variant that already has some
 * is adjusted from here (units in or out), not typed again, and the form is told the new quantity.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';

const adjustAction = mock(async (_input: { delta: number; branchId: string }, _storeId: string) => ({
  hasError: false,
  payload: { quantity: 12 },
  message: 'ok',
}));
mock.module('@/features/products/actions/adjust-inventory.action', () => ({ adjustInventoryAction: adjustAction }));
mock.module('@/features/products/actions/get-variant-reserved-at-branch.action', () => ({
  getVariantReservedAtBranchAction: async () => ({ hasError: false, payload: 0, message: 'ok' }),
}));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: [{ id: 'b1', name: 'Principal', isMain: true }] } }),
}));

const { FormStockAdjustButton } = await import('@/features/products/components/create-form/form-stock-adjust-button');
const { InputGroup } = await import('@/features/shadcn/components/ui/input-group');

afterEach(() => {
  cleanup();
  adjustAction.mockClear();
});

function renderButton(onAdjusted = mock((_variantId: string, _adjustment: { branchId: string; quantity: number }) => {})) {
  render(
    <InputGroup>
      <FormStockAdjustButton variantId="v1" storeId="store-1" rows={[{ branchId: 'b1', quantity: 10 }]} onAdjusted={onAdjusted} />
    </InputGroup>,
  );
  return onAdjusted;
}

describe('FormStockAdjustButton', () => {
  it('opens the adjustment panel and says it is saved at once', async () => {
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));

    expect(await screen.findByText(/se guarda al instante/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Guardar ajuste' })).toBeDefined();
  });

  it('adjusts the stock and tells the form the new quantity of the branch', async () => {
    const onAdjusted = renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Ajustar stock' }));
    await screen.findByRole('button', { name: 'Guardar ajuste' });

    fireEvent.change(screen.getByLabelText('Unidades'), { target: { value: '2' } });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Guardar ajuste' }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar ajuste' }));

    await waitFor(() => expect(adjustAction).toHaveBeenCalledTimes(1));
    expect(adjustAction.mock.calls[0][0].delta).toBe(2);
    await waitFor(() => expect(onAdjusted).toHaveBeenCalledTimes(1));
    expect(onAdjusted.mock.calls[0]).toEqual(['v1', { branchId: 'b1', quantity: 12 }]);
  });
});
