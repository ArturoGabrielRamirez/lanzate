/**
 * Reports flow UI Tests
 *
 * The notice on the expiry page (how many reports wait for approval, told as each user sees it),
 * the reports page's empty state (how a report works and who approves it, the page's only
 * explanation since the notice above the filters was removed) and its filter row (search, type
 * menu, status toggle with the pending count one tap away), and the row actions of a report: only
 * what the user can do, as icons on a computer and one "more actions" menu on a phone.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, cleanup, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';

let mobile = false;
mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => mobile }));
const dialog = () => null;
mock.module('@/features/product-expiry/components/report-batch-dialog', () => ({ ReportBatchDialog: dialog }));
mock.module('@/features/product-expiry/components/view-adjustment-dialog', () => ({ ViewAdjustmentDialog: dialog }));
mock.module('@/features/product-expiry/components/renewal-approval-dialog', () => ({ RenewalApprovalDialog: dialog }));
mock.module('@/features/product-expiry/components/correction-approval-dialog', () => ({ CorrectionApprovalDialog: dialog }));

const { ExpiryPendingReportsNotice } = await import('@/features/product-expiry/components/expiry-pending-reports-notice');
const { ExpiryReportsContainer } = await import('@/features/product-expiry/components/expiry-reports-container');
const { ExpiryReportsFilters } = await import('@/features/product-expiry/components/expiry-reports-filters');
const { ReportRowActions } = await import('@/features/product-expiry/components/report-row-actions');
const { ExpiryPermissionsProvider } = await import('@/features/product-expiry/components/expiry-permissions-provider');

afterEach(() => {
  cleanup();
  mobile = false;
});

describe('ExpiryPendingReportsNotice', () => {
  it('says nothing when no report is pending', () => {
    const { container } = render(<ExpiryPendingReportsNotice count={0} subdomain="shop" canApprove />);

    expect(container.textContent).toBe('');
  });

  it('tells who can approve that the reports wait for them, with a link to the pending ones', () => {
    render(<ExpiryPendingReportsNotice count={2} subdomain="shop" canApprove />);

    expect(screen.getByRole('status').textContent).toContain('Hay 2 reportes esperando tu aprobación.');
    const link = screen.getByRole('link', { name: 'Revisar' });
    expect(link.getAttribute('href')).toContain('/stores/shop/products/expiry/reports?status=PENDING');
  });

  it('uses the singular for one report', () => {
    render(<ExpiryPendingReportsNotice count={1} subdomain="shop" canApprove />);

    expect(screen.getByRole('status').textContent).toContain('Hay 1 reporte esperando tu aprobación.');
  });

  it('tells who cannot approve that the reports wait for the owner, and only offers to see them', () => {
    render(<ExpiryPendingReportsNotice count={3} subdomain="shop" canApprove={false} />);

    expect(screen.getByRole('status').textContent).toContain('esperando la aprobación del dueño');
    expect(screen.queryByRole('link', { name: 'Revisar' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver reportes' })).toBeDefined();
  });
});

describe('ExpiryReportsContainer empty state', () => {
  it('explains how a report works, tells who can approve the pending ones will wait for them, and links to Lotes', () => {
    render(<ExpiryReportsContainer adjustments={[]} total={0} subdomain="shop" isOwnerOrAdmin />);

    expect(screen.getByText(/Un reporte se crea desde un lote vencido o por vencer/)).toBeDefined();
    expect(screen.getByText(/te van a esperar acá para que los apruebes/)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ir a Lotes' }).getAttribute('href')).toContain('/stores/shop/products/expiry');
  });

  it('tells who cannot approve that the owner does', () => {
    render(<ExpiryReportsContainer adjustments={[]} total={0} subdomain="shop" isOwnerOrAdmin={false} />);

    expect(screen.getByText(/Los aprueba el dueño/)).toBeDefined();
    expect(screen.queryByText(/para que los apruebes/)).toBeNull();
  });

  it('says nothing matches, without the explanation or the link, when a search is on', () => {
    render(<ExpiryReportsContainer adjustments={[]} total={0} subdomain="shop" isOwnerOrAdmin />, {
      nuqs: { searchParams: { search: 'leche' } },
    });

    expect(screen.getByText('No hay reportes que coincidan con los filtros.')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Ir a Lotes' })).toBeNull();
  });
});

describe('ExpiryReportsFilters', () => {
  it('has a search box, the Filters button with the type and sort, and the status toggle with the pending count', () => {
    render(<ExpiryReportsFilters pendingCount={4} />);

    expect(screen.getByRole('textbox', { name: 'Buscar reporte' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));
    expect(screen.getByRole('button', { name: /Todos los tipos/ })).toBeDefined();
    expect(screen.getByRole('button', { name: /Más recientes/ })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
    expect(screen.getByRole('group', { name: 'Estado' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Pendientes (4)' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Aprobados' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Rechazados' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('gives the status toggle the height of the row', () => {
    render(<ExpiryReportsFilters pendingCount={4} />);

    expect(screen.getByRole('group', { name: 'Estado' }).className.split(' ')).toContain('h-9');
  });

  it('filters on the pending ones with one tap', async () => {
    const updates: string[] = [];
    render(<ExpiryReportsFilters pendingCount={4} />, { nuqs: { onUrlUpdate: (event) => updates.push(event.queryString) } });

    fireEvent.click(screen.getByRole('button', { name: 'Pendientes (4)' }));

    await waitFor(() => expect(updates.some((query) => query.includes('status=PENDING'))).toBe(true));
  });

  it('starts on the status of the URL', () => {
    render(<ExpiryReportsFilters pendingCount={4} />, { nuqs: { searchParams: { status: 'PENDING' } } });

    expect(screen.getByRole('button', { name: 'Pendientes (4)' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('writes the search to the URL after the debounce, back on page 1', async () => {
    const updates: string[] = [];
    render(<ExpiryReportsFilters pendingCount={0} />, {
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar reporte' }), { target: { value: 'lot-a' } });

    await waitFor(
      () => {
        const query = new URLSearchParams(updates.at(-1));
        expect(query.get('search')).toBe('lot-a');
        expect(query.get('page') ?? '1').toBe('1');
      },
      { timeout: 2000 },
    );
  });

  it('counts search, type and batch as filters (not the status) and clears them, keeping the status', async () => {
    const updates: string[] = [];
    render(<ExpiryReportsFilters pendingCount={0} />, {
      nuqs: {
        searchParams: { search: 'leche', type: 'PERDIDA_TOTAL', batchId: 'b1', status: 'PENDING' },
        onUrlUpdate: (event) => updates.push(event.queryString),
      },
    });

    expect(screen.getByText('3 filtros activos')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect([...query.keys()].filter((key) => key !== 'page')).toEqual(['status']);
      expect(query.get('status')).toBe('PENDING');
    });
  });
});

const pending = { id: 'a1', status: 'PENDING', type: 'PERDIDA_TOTAL' } as never;
const approved = { id: 'a1', status: 'APPROVED', type: 'PERDIDA_TOTAL' } as never;
const rejected = { id: 'a1', status: 'REJECTED', type: 'PERDIDA_TOTAL' } as never;
const batch = { id: 'b1', quantity: 5, variant: null, product: { variants: [] } } as never;

function renderActions(adjustment: never, permissions: { canReport: boolean; canApprove: boolean }) {
  return render(
    <ExpiryPermissionsProvider {...permissions}>
      <ReportRowActions adjustment={adjustment} batch={batch} subdomain="shop" isOwnerOrAdmin={permissions.canApprove} />
    </ExpiryPermissionsProvider>,
  );
}

describe('ReportRowActions', () => {
  it('offers to edit a pending report only to who can report, and to review it only to who can approve', () => {
    renderActions(pending, { canReport: true, canApprove: false });
    expect(screen.queryByRole('button', { name: 'Editar reporte' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Revisar y aprobar' })).toBeNull();
    cleanup();

    renderActions(pending, { canReport: false, canApprove: true });
    expect(screen.queryByRole('button', { name: 'Editar reporte' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revisar y aprobar' })).not.toBeNull();
  });

  it('folds the actions into one "more actions" button on a phone, not a row of text buttons', () => {
    mobile = true;
    renderActions(pending, { canReport: true, canApprove: true });

    expect(screen.getByRole('button', { name: 'Más acciones' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Editar reporte' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Revisar y aprobar' })).toBeNull();
  });

  it('draws nothing on a phone when the user has no action for the report', () => {
    mobile = true;
    renderActions(pending, { canReport: false, canApprove: false });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('only has the icon on a computer', () => {
    renderActions(pending, { canReport: true, canApprove: true });

    expect(screen.getByRole('button', { name: 'Revisar y aprobar' }).textContent).toBe('');
  });

  it('lets anyone open a rejected or withdrawn report, as "Ver reporte cerrado"', () => {
    renderActions(rejected, { canReport: false, canApprove: false });

    expect(screen.getByRole('button', { name: 'Ver reporte cerrado' })).toBeDefined();
  });

  it('lets anyone see an approved report', () => {
    renderActions(approved, { canReport: false, canApprove: false });

    expect(screen.getByRole('button', { name: 'Ver reporte aprobado' })).toBeDefined();
  });
});
