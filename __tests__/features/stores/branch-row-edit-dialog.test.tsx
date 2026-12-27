/**
 * BranchCardRow edit action with the real EditBranchForm
 *
 * Covers:
 * - the "edit" action opens the edit dialog through the form's controlled mode
 * - closing it hands focus back to the edit button
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';

mock.module('@/features/stores/actions/get-branch-for-edit.action', () => ({
  getBranchForEditAction: () => new Promise(() => {}),
}));
mock.module('@/features/stores/components/delete-branch-dialog', () => ({ DeleteBranchDialog: () => null }));
mock.module('@/features/products/components/inventory/transfer-stock-dialog', () => ({ TransferStockDialog: () => null }));
mock.module('@/features/stores/actions/set-main-branch.action', () => ({
  setMainBranchAction: async () => ({ hasError: false }),
}));

const { BranchCardRow } = await import('@/features/stores/components/branch-card-row');

afterEach(cleanup);

const branch = {
  id: 'b1', name: 'Centro', address: null, phone: null, email: null, isMain: false,
  openingHours: null, createdAt: new Date('2026-01-05T12:00:00Z'), storeId: 's1',
} as never;

describe('BranchCardRow edit action', () => {
  it('opens the real edit dialog and returns focus to the edit button when it closes', async () => {
    render(<BranchCardRow branch={branch} storeId="s1" subdomain="shop" canManageStock />);
    const edit = screen.getByRole('button', { name: 'Editar sucursal' });
    edit.focus();
    fireEvent.click(edit);

    expect(await screen.findByRole('dialog')).not.toBeNull();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(edit));
  });
});
