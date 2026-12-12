/**
 * Branches list (operations/branches)
 *
 * Covers:
 * - the banner: nothing for 0 branches without hours, a warning for 1 or more
 * - the row: its actions in the shared order (view, edit, transfer stock, set as main), delete
 *   and expand work as separate desktop controls, and every row button is outline + icon-xs
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';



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
    <BranchCardRow
      branch={{ ...(branch as object), ...overrides } as never}
      summary={{ cashRegisterCount: 3, openShiftCount: 2, activeEmployeeCount: 7 }}
      storeId="s1"
      subdomain="shop"
      canManageStock
    />,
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

describe('BranchCardRow main badge', () => {
  it('shows the "Principal" badge only on the main branch', () => {
    renderRow({ isMain: true });
    expect(screen.getByText(messages.store.branches.mainBadge)).toBeTruthy();
  });

  it('does not show the badge on a branch that is not the main one', () => {
    renderRow({ isMain: false });
    expect(screen.queryByText(messages.store.branches.mainBadge)).toBeNull();
  });
});

describe('BranchCardRow actions', () => {
  it('compresses consecutive opening days into a range in the row', () => {
    renderRow({
      openingHours: {
        isOpen24Hours: false,
        schedules: [{
          days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
          openTime: '09:00',
          closeTime: '18:00',
        }],
      },
    });

    expect(screen.getByText('Lun-Sáb 09:00–18:00')).not.toBeNull();
  });

  it('shows view, edit, transfer stock, set as main and delete as separate desktop actions', () => {
    const { container } = renderRow();

    // the view action is a link, the others are buttons: read both in DOM order
    const names = [...container.querySelectorAll('a[aria-label], button[aria-label]')].map((element) => element.getAttribute('aria-label'));
    const wanted = ['Ver sucursal', 'Editar sucursal', 'Transferir stock', 'Marcar como principal'];
    const positions = wanted.map((name) => names.indexOf(name));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(screen.getByRole('button', { name: 'Eliminar sucursal' })).toBeTruthy();
    expect(names).not.toContain('Más opciones');
  });

  it('shows delete as a separate destructive action', () => {
    renderRow();

    expect(screen.getByRole('button', { name: 'Eliminar sucursal' })).not.toBeNull();
  });

  it('draws "set as main" disabled, with the reason as tooltip, on the main branch', async () => {
    renderRow({ isMain: true });

    const button = screen.getByRole('button', { name: 'Marcar como principal' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.focus(button);
    fireEvent.pointerMove(button);
    await waitFor(() => expect(screen.getAllByText(messages.store.branches.alreadyMain).length).toBeGreaterThan(0));
  });

  it('keeps "set as main" enabled on a branch that is not the main one', () => {
    renderRow({ isMain: false });

    expect((screen.getByRole('button', { name: 'Marcar como principal' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('hides the transfer action without stock permission', () => {
    render(<BranchCardRow branch={branch} storeId="s1" subdomain="shop" canManageStock={false} />);

    expect(screen.queryByRole('button', { name: 'Transferir stock' })).toBeNull();
  });

  it('expands the row', () => {
    renderRow();

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('branch-b1');
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
    expect(screen.getByText('Resumen de actividad')).not.toBeNull();
    expect(screen.getByText('Cajas').previousElementSibling?.textContent).toBe('3');
    expect(screen.getByText('Empleados activos').previousElementSibling?.textContent).toBe('7');
    expect(screen.getByText('Turnos abiertos').previousElementSibling?.textContent).toBe('2');
    expect(document.querySelector('[data-slot="base-card-expandable"][data-expanded="true"]')).not.toBeNull();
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

describe('BranchListContainer paging', () => {
  it('shows the effective page in the footer (page 2 of 12) and its rows, not the empty state', async () => {
    const { BranchListContainer } = await import('@/features/stores/components/branch-list-container');
    const rows = [
      { ...(branch as object), id: 'b10', name: 'Sucursal 10' },
      { ...(branch as object), id: 'b11', name: 'Sucursal 11' },
    ] as never[];

    const { container } = render(
      <BranchListContainer branches={rows} total={12} page={2} pageSize={10} storeId="s1" subdomain="shop" canManageStock />,
    );

    expect(screen.queryByText(messages.store.branches.emptyTitle)).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Ver detalles' })).toHaveLength(2);
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });
});
