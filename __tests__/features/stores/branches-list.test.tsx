/**
 * Branches list (operations/branches)
 *
 * Covers:
 * - the banner: nothing for 0 branches without hours, a warning for 1 or more
 * - the row: its actions in the shared order (view, edit, transfer stock, set as main) with
 *   "delete" inside the "more actions" menu, expand still works, and every row button is outline + icon-xs
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';



mock.module('@/features/stores/components/edit-branch-form', () => ({
  EditBranchForm: () => null,
}));
mock.module('@/features/stores/components/delete-branch-dialog', () => ({ DeleteBranchDialog: () => null }));
mock.module('@/features/products/components/inventory/transfer-stock-dialog', () => ({ TransferStockDialog: () => null }));
mock.module('@/features/stores/actions/set-main-branch.action', () => ({
  setMainBranchAction: async () => ({ hasError: false }),
}));

const { buildBranchesBanner } = await import('@/features/stores/utils/build-branches-banner');
const { BranchCardRow } = await import('@/features/stores/components/branch-card-row');

afterEach(cleanup);

const branch = {
  id: 'b1',
  name: 'Centro',
  address: 'Calle 123',
  phone: '123',
  email: null,
  isMain: false,
  openingHours: null,
  createdAt: new Date('2026-01-05T12:00:00Z'),
  storeId: 's1',
} as never;

function renderRow(overrides: Record<string, unknown> = {}) {
  return render(
    <BranchCardRow branch={{ ...(branch as object), ...overrides } as never} storeId="s1" subdomain="shop" canManageStock />,
  );
}

describe('buildBranchesBanner', () => {
  it('returns null when every branch has opening hours', () => {
    expect(buildBranchesBanner(0)).toBeNull();
  });

  it('returns a warning when some branches have no opening hours', () => {
    const banner = buildBranchesBanner(2);
    expect(banner?.variant).toBe('warning');
    expect(banner?.message).toBeTruthy();
  });

  it('applies the translator to the texts', () => {
    const banner = buildBranchesBanner(2, (key, values) => `${key}:${values?.count ?? ''}`);
    expect(banner?.title).toBe('bannerNoHoursTitle:');
    expect(banner?.message).toBe('bannerNoHoursMessage:2');
  });
});

describe('BranchCardRow actions', () => {
  it('shows view, edit, transfer stock and set as main in that order, with delete in the menu', () => {
    const { container } = renderRow();

    // the view action is a link, the others are buttons: read both in DOM order
    const names = [...container.querySelectorAll('a[aria-label], button[aria-label]')].map((element) => element.getAttribute('aria-label'));
    const wanted = ['Ver sucursal', 'Editar sucursal', 'Transferir stock', 'Marcar como principal'];
    const positions = wanted.map((name) => names.indexOf(name));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(screen.queryByRole('button', { name: 'Eliminar sucursal' })).toBeNull();
    expect(names).toContain('Más opciones');
  });

  it('keeps delete inside the "more actions" menu', async () => {
    renderRow();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Más opciones' }), { key: 'ArrowDown' });

    expect(await screen.findByText('Eliminar sucursal')).not.toBeNull();
  });

  it('does not offer "set as main" on the main branch', () => {
    renderRow({ isMain: true });

    expect(screen.queryByRole('button', { name: 'Marcar como principal' })).toBeNull();
  });

  it('hides the transfer action without stock permission', () => {
    render(<BranchCardRow branch={branch} storeId="s1" subdomain="shop" canManageStock={false} />);

    expect(screen.queryByRole('button', { name: 'Transferir stock' })).toBeNull();
  });

  it('expands the row', () => {
    renderRow();

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
  });

  it('gives the expand toggle, the view button and the actions the outline + icon-xs look', () => {
    renderRow();

    for (const name of ['Ver detalles', 'Ver sucursal', 'Editar sucursal', 'Transferir stock']) {
      const button = [...screen.queryAllByRole('button', { name }), ...screen.queryAllByRole('link', { name })][0];
      // size-6 is icon-xs; border-primary + bg-transparent are the outline look
      const classes = button.className.split(/\s+/);
      for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    }
  });
});
