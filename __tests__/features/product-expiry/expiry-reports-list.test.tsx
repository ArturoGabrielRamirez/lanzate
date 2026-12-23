/**
 * products/expiry/reports, the full history of lot reports, on the shared list blocks
 *
 * Covers:
 * - the footer: the page size selector shows 10 by default (the selector used to come out empty: an unvalidated
 *   `parseInt` of `?pageSize=` plus a separate nuqs default) and shows 25 when that is the size; the page size of the URL is read
 *   with `parseListPagination` (only the valid sizes, anything else falls back to 10)
 * - the toolbar: search, the Filters button, the status ToggleGroup with the pending count and the
 *   "clear batch filter" link only with a `batchId`; no export button
 * - the row: an expand toggle (outline / icon-xs, state on aria-expanded / data-expanded because
 *   BaseCardExpandable keeps its children in the DOM) whose area shows the reason and the rest of
 *   the report; every row action as an icon in the common order, "Editar reporte" drawn disabled
 *   with its reason once the report is closed, hidden for who cannot report
 * - the status takes its tone from the feature map (StatusBadge)
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import type { SerializableBatchAdjustmentWithContext } from '@/features/product-expiry/types';
import messages from '@/messages/es.json';

let mobile = false;
mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => mobile }));
const dialog = () => null;
const viewDialog = ({ open, readOnly }: { open: boolean; readOnly?: boolean }) =>
  open ? <div data-testid="view-adjustment-dialog" data-read-only={readOnly ? 'true' : 'false'} /> : null;
mock.module('@/features/product-expiry/components/report-batch-dialog', () => ({ ReportBatchDialog: dialog }));
mock.module('@/features/product-expiry/components/view-adjustment-dialog', () => ({ ViewAdjustmentDialog: viewDialog }));
mock.module('@/features/product-expiry/components/renewal-approval-dialog', () => ({ RenewalApprovalDialog: dialog }));
mock.module('@/features/product-expiry/components/correction-approval-dialog', () => ({ CorrectionApprovalDialog: dialog }));

// Radix pieces (the Filters dialog, menus, the page size select) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const actionCalls: Array<Record<string, string | string[] | undefined> | undefined> = [];
const allReports = Array.from({ length: 12 }, (_, index) => ({ id: `adj-${index}` }));
mock.module('@/features/product-expiry/actions/get-batch-adjustments-by-store.action', () => ({
  getBatchAdjustmentsByStoreAction: async (_subdomain: string, params?: Record<string, string | string[] | undefined>) => {
    actionCalls.push(params);
    const page = Number(params?.page ?? 1);
    const pageSize = Number(params?.pageSize ?? 10);
    return {
      hasError: false,
      payload: { adjustments: allReports.slice((page - 1) * pageSize, page * pageSize), total: allReports.length, page, pageSize },
    };
  },
}));

const { loadExpiryReportsPage } = await import('@/features/product-expiry/utils/load-expiry-reports-page');
const { ExpiryReportsBatchBanner } = await import('@/features/product-expiry/components/expiry-reports-batch-banner');
const { ExpiryReportsContainer } = await import('@/features/product-expiry/components/expiry-reports-container');
const { ExpiryReportsFilters } = await import('@/features/product-expiry/components/expiry-reports-filters');
const { ExpiryReportsSkeleton } = await import('@/features/product-expiry/components/expiry-reports-skeleton');
const { ExpiryPermissionsProvider } = await import('@/features/product-expiry/components/expiry-permissions-provider');
const { StatusBadge } = await import('@/features/global/components/status-badge/status-badge');
const { reportStatusDisplay } = await import('@/features/product-expiry/utils/report-status');
const { parseExpiryReportsParams } = await import('@/features/product-expiry/utils/parse-expiry-reports-params');
const { BATCH_ADJUSTMENT_STATUS_TONE } = await import('@/features/product-expiry/constants/expiry-status-tone.constants');

afterEach(() => {
  cleanup();
  mobile = false;
});

const reportsPage = messages.store.productExpiry.reportsPage;
const actions = messages.store.productExpiry.actions;
const recent = messages.store.productExpiry.recentReports;

function makeAdjustment(overrides: Record<string, unknown> = {}): SerializableBatchAdjustmentWithContext {
  return {
    id: 'adj-1',
    batchId: 'batch-1',
    type: 'PERDIDA_TOTAL',
    status: 'PENDING',
    reportedById: 'user-1',
    approvedById: null,
    rejectedById: null,
    reason: 'Se cortó la cadena de frío durante el fin de semana',
    costAmount: 1500,
    newBatchId: null,
    createdAt: '2026-11-20T15:30:00.000Z',
    approvedAt: null,
    rejectedAt: null,
    rejectionReason: null,
    batch: {
      id: 'batch-1',
      batchCode: 'LOT-A',
      quantity: 10,
      branch: { id: 'branch-1', name: 'Sucursal Norte' },
      variant: null,
      product: { id: 'prod-1', name: 'Leche entera', status: 'ACTIVE', variants: [] },
    },
    reportedBy: { id: 'user-1', username: 'ana', displayName: 'Ana Gómez' },
    approvedBy: null,
    rejectedBy: null,
    ...overrides,
  } as unknown as SerializableBatchAdjustmentWithContext;
}

const approvedAdjustment = () =>
  makeAdjustment({
    id: 'adj-approved',
    status: 'APPROVED',
    approvedById: 'user-2',
    approvedAt: '2026-11-21T10:00:00.000Z',
    approvedBy: { id: 'user-2', username: 'beto', displayName: 'Beto Ruiz' },
  });

const rejectedAdjustment = () =>
  makeAdjustment({
    id: 'adj-rejected',
    status: 'REJECTED',
    rejectedById: 'user-2',
    rejectedAt: '2026-11-21T11:00:00.000Z',
    rejectionReason: 'La foto no muestra el lote',
    rejectedBy: { id: 'user-2', username: 'beto', displayName: 'Beto Ruiz' },
  });

interface RenderOptions {
  adjustments?: SerializableBatchAdjustmentWithContext[];
  total?: number;
  page?: number;
  pageSize?: number;
  canReport?: boolean;
  canApprove?: boolean;
  nuqs?: NonNullable<Parameters<typeof render>[1]>['nuqs'];
}

function renderContainer({
  adjustments = [makeAdjustment()],
  total = adjustments.length,
  page = 1,
  pageSize = 10,
  canReport = true,
  canApprove = true,
  nuqs,
}: RenderOptions = {}) {
  return render(
    <ExpiryPermissionsProvider canReport={canReport} canApprove={canApprove}>
      <ExpiryReportsContainer
        adjustments={adjustments}
        total={total}
        page={page}
        pageSize={pageSize}
        subdomain="shop"
        isOwnerOrAdmin={canApprove}
      />
    </ExpiryPermissionsProvider>,
    { nuqs },
  );
}

describe('the footer (page size)', () => {
  it('shows 10 in the page size selector by default, not an empty one', () => {
    renderContainer({ total: 25 });

    const selector = screen.getByRole('combobox');
    expect(selector.textContent).toBe('10');
  });

  it('shows 25 when that is the page size', () => {
    renderContainer({ total: 60, pageSize: 25 });

    expect(screen.getByRole('combobox').textContent).toBe('25');
  });

  it('says how many reports of the total the page shows', () => {
    const { container } = renderContainer({ total: 25 });

    expect(container.textContent).toContain('de 25');
  });

  it('draws no footer when there is no report', () => {
    renderContainer({ adjustments: [], total: 0 });

    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('writes the page size to the URL and goes back to page 1', async () => {
    const updates: string[] = [];
    renderContainer({
      total: 60,
      page: 3,
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: '25' }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('pageSize')).toBe('25');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('parseExpiryReportsParams', () => {
  it('defaults to page 1 and 10 per page', () => {
    expect(parseExpiryReportsParams({})).toMatchObject({ page: 1, pageSize: 10 });
  });

  it('accepts a valid page size and page', () => {
    expect(parseExpiryReportsParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
  });

  it('falls back to 10 on a size that is not an option (the empty selector: an unvalidated parseInt)', () => {
    expect(parseExpiryReportsParams({ pageSize: '30' }).pageSize).toBe(10);
    expect(parseExpiryReportsParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseExpiryReportsParams({ pageSize: 'abc' }).pageSize).toBe(10);
  });

  it('hands the action the parsed page and size next to the other filters', () => {
    const { query } = parseExpiryReportsParams({ status: 'PENDING', page: '2', pageSize: '7' });

    expect(query).toMatchObject({ status: 'PENDING', page: '2', pageSize: '10' });
  });
});

describe('the toolbar', () => {
  it('keeps the search, the Filters button and the status ToggleGroup with the pending count', () => {
    render(<ExpiryReportsFilters pendingCount={4} />);

    expect(screen.getByRole('textbox', { name: reportsPage.searchLabel })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeDefined();
    expect(screen.getByRole('group', { name: reportsPage.filterStatusLabel })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Pendientes (4)' })).toBeDefined();
    expect(screen.getByRole('button', { name: reportsPage.filterStatusApproved })).toBeDefined();
    expect(screen.getByRole('button', { name: reportsPage.filterStatusRejected })).toBeDefined();
    expect(screen.getByRole('button', { name: reportsPage.filterStatusAll })).toBeDefined();
  });

  it('has no export button', () => {
    render(<ExpiryReportsFilters pendingCount={4} />);

    expect(screen.queryByRole('button', { name: /exportar|csv/i })).toBeNull();
  });

  it('offers to clear the batch filter only while the list is scoped to a batch, and does it', async () => {
    const { unmount } = render(<ExpiryReportsFilters pendingCount={0} />);
    expect(screen.queryByRole('button', { name: reportsPage.clearBatchFilter })).toBeNull();
    unmount();

    const updates: string[] = [];
    render(<ExpiryReportsFilters pendingCount={0} />, {
      nuqs: { searchParams: { batchId: 'b1', page: '2' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.click(screen.getByRole('button', { name: reportsPage.clearBatchFilter }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('batchId')).toBeNull();
      expect(query.get('page') ?? '1').toBe('1');
    });
  });

  it('goes back to page 1 when the status changes', async () => {
    const updates: string[] = [];
    render(<ExpiryReportsFilters pendingCount={4} />, {
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Pendientes (4)' }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('status')).toBe('PENDING');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('the loading state', () => {
  it('ends with the footer in its loading shape', () => {
    const { container } = render(<ExpiryReportsSkeleton />);

    expect(container.textContent).toContain(messages.pagination.rowsPerPage);
  });
});

describe('the report row', () => {
  it('opens the same pending-report dialog from the title and the eye action', () => {
    renderContainer();

    fireEvent.click(screen.getByRole('button', { name: 'Leche entera' }));
    expect(screen.getByTestId('view-adjustment-dialog').getAttribute('data-read-only')).toBe('false');
    expect(screen.getByRole('button', { name: reportsPage.expandAria }).getAttribute('aria-expanded')).toBe('false');

    cleanup();
    renderContainer();

    fireEvent.click(screen.getByRole('button', { name: actions.viewReport }));
    expect(screen.getByTestId('view-adjustment-dialog').getAttribute('data-read-only')).toBe('false');
  });

  it('opens the read-only dialog from a closed report title', () => {
    renderContainer({ adjustments: [approvedAdjustment()], canApprove: false });

    fireEvent.click(screen.getByRole('button', { name: 'Leche entera' }));
    expect(screen.getByTestId('view-adjustment-dialog').getAttribute('data-read-only')).toBe('true');
  });

  it('links the toggle to the expandable area it opens (aria-controls and id)', () => {
    const { container } = renderContainer();

    const toggle = screen.getByRole('button', { name: reportsPage.expandAria });
    expect(toggle.getAttribute('aria-controls')).toBe('report-adj-1');
    expect(container.querySelector('#report-adj-1')).not.toBeNull();
  });

  it('labels a withdrawn report as withdrawn, with the withdrawal reason', () => {
    const withdrawn = makeAdjustment({
      id: 'adj-w',
      status: 'REJECTED',
      rejectedById: 'user-1',
      rejectedAt: '2026-11-21T11:00:00.000Z',
      rejectionReason: 'Me equivoqué de lote',
      rejectedBy: { id: 'user-1', username: 'ana', displayName: 'Ana Gómez' },
    });
    const { container } = renderContainer({ adjustments: [withdrawn] });
    fireEvent.click(screen.getByRole('button', { name: reportsPage.expandAria }));

    const area = container.querySelector('#report-adj-w') as HTMLElement;
    expect(within(area).getByText(reportsPage.detail.withdrawnBy)).toBeDefined();
    expect(within(area).getByText(reportsPage.detail.withdrawalReason)).toBeDefined();
    expect(within(area).queryByText(reportsPage.detail.rejectedBy)).toBeNull();
  });

  it('gives the expand toggle the outline / icon-xs look and flips its state', () => {
    const { container } = renderContainer();

    const toggle = screen.getByRole('button', { name: reportsPage.expandAria });
    expect(toggle.className).toContain('dark:bg-input/30');
    expect(toggle.className).toContain('size-6');
    expect(toggle.className).not.toContain('size-7');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();

    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: reportsPage.collapseAria }).getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('[data-expanded="true"]')).not.toBeNull();
  });

  it('shows the reason, the loss and who reported it in the expanded area', () => {
    const { container } = renderContainer();
    fireEvent.click(screen.getByRole('button', { name: reportsPage.expandAria }));

    const area = container.querySelector('#report-adj-1') as HTMLElement;
    expect(within(area).getByText(reportsPage.detail.reason)).toBeDefined();
    expect(within(area).getByText('Se cortó la cadena de frío durante el fin de semana')).toBeDefined();
    expect(within(area).getByText(reportsPage.detail.loss)).toBeDefined();
    expect(area.textContent).toContain('1.500,00');
    expect(within(area).getByText(reportsPage.detail.reportedBy)).toBeDefined();
    expect(within(area).getByText('Ana Gómez · 20/11/2026 12:30')).toBeDefined();
  });

  it('shows who approved an approved report and when', () => {
    const { container } = renderContainer({ adjustments: [approvedAdjustment()] });
    fireEvent.click(screen.getByRole('button', { name: reportsPage.expandAria }));

    const area = container.querySelector('#report-adj-approved') as HTMLElement;
    expect(area.textContent).toContain(reportsPage.detail.approvedBy);
    expect(area.textContent).toContain('Beto Ruiz');
  });

  it('shows the rejection reason of a rejected report', () => {
    const { container } = renderContainer({ adjustments: [rejectedAdjustment()] });
    fireEvent.click(screen.getByRole('button', { name: reportsPage.expandAria }));

    const area = container.querySelector('#report-adj-rejected') as HTMLElement;
    expect(area.textContent).toContain(reportsPage.detail.rejectedBy);
    expect(area.textContent).toContain(reportsPage.detail.rejectionReason);
    expect(area.textContent).toContain('La foto no muestra el lote');
  });

  it('does not toggle the row when an action button is clicked', () => {
    const { container } = renderContainer();

    fireEvent.click(screen.getByRole('button', { name: actions.editReport }));

    expect(screen.getByRole('button', { name: reportsPage.expandAria }).getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();
  });
});

describe('the row actions', () => {
  it('has every action as an outline / icon-xs icon button, in the order view, edit', () => {
    renderContainer();

    const review = screen.getByRole('button', { name: actions.viewReport });
    const edit = screen.getByRole('button', { name: actions.editReport });
    for (const button of [review, edit]) {
      expect(button.className).toContain('dark:bg-input/30');
      expect(button.className).toContain('size-6');
      expect(button.textContent).toBe('');
    }
    expect(review.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the expand toggle after the actions', () => {
    renderContainer();

    const edit = screen.getByRole('button', { name: actions.editReport });
    const toggle = screen.getByRole('button', { name: reportsPage.expandAria });
    expect(edit.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('hides edit for who cannot report and review for who cannot approve (permissions hide)', () => {
    renderContainer({ canReport: false, canApprove: false });

    expect(screen.queryByRole('button', { name: actions.editReport })).toBeNull();
    expect(screen.queryByRole('button', { name: actions.viewReport })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Leche entera' })).toBeNull();
    expect(screen.getByText('Leche entera')).toBeTruthy();
  });

  it('draws edit disabled once the report is closed, and lets anyone see the closed report', () => {
    renderContainer({ adjustments: [approvedAdjustment()], canApprove: false });

    const edit = screen.getByRole('button', { name: actions.editReport }) as HTMLButtonElement;
    expect(edit.disabled).toBe(true);
    expect(screen.getByRole('button', { name: actions.viewApproved })).toBeDefined();
  });

  it('labels the view of a rejected or withdrawn report as a closed one', () => {
    renderContainer({ adjustments: [rejectedAdjustment()], canApprove: false });

    expect(screen.getByRole('button', { name: actions.viewRejected })).toBeDefined();
  });

  it('folds every action into the "more actions" menu on a phone, with the reason of the disabled edit as a visible line', async () => {
    mobile = true;
    renderContainer({ adjustments: [approvedAdjustment()] });

    expect(screen.queryByRole('button', { name: actions.editReport })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: actions.moreActions }));

    expect(await screen.findByText(actions.viewApproved)).toBeDefined();
    expect(await screen.findByText(actions.editReport)).toBeDefined();
    // A phone has no hover: the reason of the disabled edit is a visible line of its item
    expect(await screen.findByText(actions.editReportClosed)).toBeDefined();
  });
});

describe('the report status', () => {
  it('maps every state to its tone', () => {
    expect(BATCH_ADJUSTMENT_STATUS_TONE).toEqual({
      PENDING: 'warning',
      APPROVED: 'success',
      REJECTED: 'danger',
      WITHDRAWN: 'muted',
    });
  });

  it('tells a rejection from a withdrawal by who closed the report', () => {
    expect(reportStatusDisplay({ status: 'PENDING', reportedById: 'a' }).tone).toBe('warning');
    expect(reportStatusDisplay({ status: 'APPROVED', reportedById: 'a' }).tone).toBe('success');
    expect(reportStatusDisplay({ status: 'REJECTED', reportedById: 'a', rejectedById: 'b' }).tone).toBe('danger');
    expect(reportStatusDisplay({ status: 'REJECTED', reportedById: 'a', rejectedById: 'a' }).tone).toBe('muted');
  });

  function badgeClass(label: string) {
    const element = screen.getAllByText(label)[0];
    return (element.closest('[data-slot="badge"]') ?? element).className;
  }

  function referenceClass(tone: 'warning' | 'success' | 'danger') {
    cleanup();
    render(<StatusBadge tone={tone}>x</StatusBadge>);
    const element = screen.getByText('x');
    return (element.closest('[data-slot="badge"]') ?? element).className;
  }

  it('draws each state with the StatusBadge look of its tone', () => {
    const rows: Array<[SerializableBatchAdjustmentWithContext, string, 'warning' | 'success' | 'danger']> = [
      [makeAdjustment(), recent.statusPending, 'warning'],
      [approvedAdjustment(), recent.statusApproved, 'success'],
      [rejectedAdjustment(), recent.statusRejected, 'danger'],
    ];

    for (const [adjustment, label, tone] of rows) {
      renderContainer({ adjustments: [adjustment] });
      const rendered = badgeClass(label);
      expect(rendered).toBe(referenceClass(tone));
    }
  });

  it('shows the status inside the row, next to its type', () => {
    renderContainer();

    expect(within(screen.getByRole('button', { name: reportsPage.expandAria }).closest('[data-slot="base-card"]') as HTMLElement).getAllByText(recent.statusPending).length).toBeGreaterThan(0);
  });
});

describe('loadExpiryReportsPage', () => {
  it('clamps a stale page past the end to the last one and returns that page (12 reports, 10 per page)', async () => {
    actionCalls.length = 0;
    const { result, page } = await loadExpiryReportsPage('shop', { page: '99' });

    expect(page).toBe(2);
    expect(result.payload?.adjustments).toHaveLength(2);
    expect(actionCalls.at(-1)?.page).toBe('2');
  });

  it('keeps an existing page as it is, with one read', async () => {
    actionCalls.length = 0;
    const { page, result } = await loadExpiryReportsPage('shop', { page: '1' });

    expect(page).toBe(1);
    expect(result.payload?.adjustments).toHaveLength(10);
    expect(actionCalls).toHaveLength(1);
  });

  it('reads with the page size of the URL when it is an option', async () => {
    actionCalls.length = 0;
    const { pageSize, result } = await loadExpiryReportsPage('shop', { pageSize: '25' });

    expect(pageSize).toBe(25);
    expect(actionCalls.at(-1)?.pageSize).toBe('25');
    expect(result.payload?.adjustments).toHaveLength(12);
  });

  it('renders the clamped page with the footer on page 2, not the empty state', async () => {
    const { result, page, pageSize } = await loadExpiryReportsPage('shop', { page: '99' });
    const adjustments = (result.payload?.adjustments ?? []).map((row) => makeAdjustment({ id: row.id }));
    const { container } = renderContainer({ adjustments, total: result.payload?.total, page, pageSize });

    expect(screen.queryByText(reportsPage.emptyTitle)).toBeNull();
    expect(screen.getAllByRole('button', { name: reportsPage.expandAria })).toHaveLength(2);
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });

  it('keeps the real empty state on page 1 when there is no report at all', () => {
    renderContainer({ adjustments: [], total: 0, page: 1 });

    expect(screen.getByText(reportsPage.emptyTitle)).toBeDefined();
  });
});

describe('the batch banner', () => {
  it('shows the notice only while the list is scoped to a batch', () => {
    const { container, unmount } = render(<ExpiryReportsBatchBanner />);
    expect(container.textContent).toBe('');
    unmount();

    render(<ExpiryReportsBatchBanner batchId="b1" />);
    expect(screen.getByRole('status').textContent).toContain(reportsPage.batchFilterNotice);
  });
});
