/**
 * StockAdjustForm — the "stock actual" line
 *
 * It is the stock of the SELECTED branch. With several branches the line says which one and gives the
 * total of all of them, so a 200 in the form next to a 400 in the table is not read as a mismatch.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';

let branches = [
  { id: 'b-main', name: 'Principal', isMain: true },
  { id: 'b-norte', name: 'Norte', isMain: false },
];

mock.module('@/features/products/actions/adjust-inventory.action', () => ({
  adjustInventoryAction: async () => ({ hasError: false, payload: { quantity: 1 }, message: 'ok' }),
}));
mock.module('@/features/products/actions/get-variant-reserved-at-branch.action', () => ({
  getVariantReservedAtBranchAction: async () => ({ hasError: false, payload: 0, message: 'ok' }),
}));
mock.module('@/features/stores/actions/get-branches.action', () => ({
  getBranchesAction: async () => ({ hasError: false, payload: { data: branches } }),
}));

const { StockAdjustForm } = await import('@/features/products/components/admin-detail/stock-adjust-form');

afterEach(cleanup);

const variant = {
  id: 'v1',
  inventory: [
    { branchId: 'b-main', quantity: 200 },
    { branchId: 'b-norte', quantity: 200 },
  ],
};

describe('StockAdjustForm current stock line', () => {
  it('names the branch and gives the total of every branch when the store has several', async () => {
    branches = [
      { id: 'b-main', name: 'Principal', isMain: true },
      { id: 'b-norte', name: 'Norte', isMain: false },
    ];
    render(<StockAdjustForm variant={variant} storeId="s1" onDone={() => {}} />);

    await waitFor(() =>
      expect(screen.getByText('Stock actual en Principal: 200 unidades. Total en todas las sucursales: 400.')).toBeDefined(),
    );
  });

  it('keeps the plain line with a single branch: there is no other figure to confuse it with', async () => {
    branches = [{ id: 'b-main', name: 'Principal', isMain: true }];
    render(<StockAdjustForm variant={{ id: 'v1', inventory: [{ branchId: 'b-main', quantity: 200 }] }} storeId="s1" onDone={() => {}} />);

    await waitFor(() => expect(screen.getByText('Stock actual: 200 unidades')).toBeDefined());
  });
});
