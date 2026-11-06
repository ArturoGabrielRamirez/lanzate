/**
 * Reports flow UI Tests
 *
 * The notice on the expiry page (how many reports wait for approval, told as each user sees it),
 * the introduction and the filters of the reports page (visible labels, pending ones one tap away
 * with their count), and the row actions of a report: only what the user can do, with the text of
 * each button on a phone.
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
const { ExpiryReportsIntro } = await import('@/features/product-expiry/components/expiry-reports-intro');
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

describe('ExpiryReportsIntro', () => {
  it('explains how a report works and tells who can approve that the pending ones wait for them', () => {
    render(<ExpiryReportsIntro subdomain="shop" canApprove />);

    expect(screen.getByText(/Un reporte se crea desde un lote vencido o por vencer/)).toBeDefined();
    expect(screen.getByText(/esperando tu aprobación/)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ir a Vencimientos' }).getAttribute('href')).toContain('/stores/shop/products/expiry');
  });

  it('tells who cannot approve that the owner does', () => {
    render(<ExpiryReportsIntro subdomain="shop" canApprove={false} />);

    expect(screen.getByText(/Los aprueba el dueño/)).toBeDefined();
    expect(screen.queryByText(/esperando tu aprobación/)).toBeNull();
  });
});

describe('ExpiryReportsFilters', () => {
  it('labels both filters and shows the pending count', () => {
    render(<ExpiryReportsFilters pendingCount={4} />);

    expect(screen.getByText('Estado')).toBeDefined();
    expect(screen.getByText('Tipo')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Pendientes (4)' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Aprobados' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Rechazados' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true');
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

  it('shows the text of each button on a phone, where a tooltip cannot be hovered', () => {
    mobile = true;
    renderActions(pending, { canReport: true, canApprove: true });

    expect(screen.getByRole('button', { name: 'Editar reporte' }).textContent).toBe('Editar reporte');
    expect(screen.getByRole('button', { name: 'Revisar y aprobar' }).textContent).toBe('Revisar y aprobar');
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
