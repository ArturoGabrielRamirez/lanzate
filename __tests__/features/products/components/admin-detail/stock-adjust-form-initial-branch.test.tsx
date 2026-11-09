/**
 * StockAdjustForm — the branch it opens on
 *
 * From a row of the stock-by-branch section the form opens on THAT branch (so loading the first units
 * of a branch that has none is one click away); without one it opens on the main branch.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/products/actions/adjust-inventory.action', () => ({
  adjustInventoryAction: async () => ({ hasError: false, payload: { quantity: 1 }, message: 'ok' }),
}));
mock.module('@/features/products/actions/get-variant-reserved-at-branch.action', () => ({
  getVariantReservedAtBranchAction: async () => ({ hasError: false, payload: 0, message: 'ok' }),
}));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({
    hasError: false,
    payload: {
      data: [
        { id: 'b-main', name: 'Principal', isMain: true },
        { id: 'b-norte', name: 'Norte', isMain: false },
      ],
    },
  }),
}));

const { StockAdjustForm } = await import('@/features/products/components/admin-detail/stock-adjust-form');

afterEach(cleanup);

const variant = { id: 'v1', inventory: [{ branchId: 'b-main', quantity: 5 }] };

describe('StockAdjustForm initial branch', () => {
  it('opens on the branch of the row it came from, even one with no stock row yet', async () => {
    render(<StockAdjustForm variant={variant} storeId="s1" initialBranchId="b-norte" onDone={() => {}} />);

    await waitFor(() => expect(screen.getByRole('combobox', { name: /Sucursal/ }).textContent).toContain('Norte'));
  });

  it('opens on the main branch when it was not given one', async () => {
    render(<StockAdjustForm variant={variant} storeId="s1" onDone={() => {}} />);

    await waitFor(() => expect(screen.getByRole('combobox', { name: /Sucursal/ }).textContent).toContain('Principal'));
  });

  it('falls back to the main branch when the given one is not a branch of the store', async () => {
    render(<StockAdjustForm variant={variant} storeId="s1" initialBranchId="gone" onDone={() => {}} />);

    await waitFor(() => expect(screen.getByRole('combobox', { name: /Sucursal/ }).textContent).toContain('Principal'));
  });
});
