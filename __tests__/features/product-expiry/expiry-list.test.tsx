/**
 * products/expiry list (lots / expiry control), filters and paging on the server
 *
 * Covers:
 * - the footer (paginator) closes both lists with their total ("de 12 elementos")
 * - the search, a filter and the switch between lists write the URL with `page` back at 1 and
 *   `shallow: false` (the server filters and pages); switching also clears the tracked filters
 * - the toolbar keeps the Con seguimiento / Sin seguimiento ToggleGroup and the "Reportes" button
 *   with its pending badge
 * - the tracked row: add lot, disable tracking (destructive, in the menu, disabled with its reason
 *   while the product has active lots) and the expand toggle with the outline / icon-xs look whose
 *   state lives on aria-expanded / data-expanded (BaseCardExpandable keeps its children in the DOM)
 * - the expiry statuses take their tone from the feature map (StatusBadge)
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import type { TrackedProductRow, UntrackedProductRow } from '@/features/product-expiry/types';
import messages from '@/messages/es.json';

mock.module('@/features/product-expiry/actions/handle-update-expiry-alert-days.action', () => ({
  handleUpdateExpiryAlertDaysAction: async () => ({ hasError: false }),
}));
mock.module('@/features/product-expiry/actions/handle-disable-expiry-tracking.action', () => ({
  handleDisableExpiryTrackingAction: async () => ({ hasError: false }),
}));
mock.module('@/features/product-expiry/actions/handle-enable-expiry-tracking.action', () => ({
  handleEnableExpiryTrackingAction: async () => ({ hasError: false }),
}));
mock.module('@/features/product-expiry/actions/get-batch-adjustments-by-store.action', () => ({
  getBatchAdjustmentsByStoreAction: async () => ({ hasError: false, payload: { adjustments: [] } }),
}));
mock.module('@/features/product-expiry/components/batch-row-actions', () => ({
  BatchRowActions: () => <div data-testid="batch-row-actions" />,
}));
mock.module('@/features/product-expiry/components/create-batch-dialog', () => ({
  CreateBatchDialog: ({ open, productId }: { open: boolean; productId: string }) =>
    open ? <div data-testid="create-batch-dialog" data-product-id={productId} /> : null,
}));

// Radix pieces (the Filters dialog, menus) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const { ExpiryListSwitcher } = await import('@/features/product-expiry/components/expiry-list-switcher');
const { ExpiryTrackedSection } = await import('@/features/product-expiry/components/expiry-tracked-section');
const { ExpiryUntrackedList } = await import('@/features/product-expiry/components/expiry-untracked-list');
const { ExpiryStatusBadge } = await import('@/features/product-expiry/components/expiry-status-badge');
const { ExpiryWarningChip } = await import('@/features/product-expiry/components/expiry-warning-chip');
const { StatusBadge } = await import('@/features/global/components/status-badge/status-badge');
const { EXPIRY_STATUS_TONE } = await import('@/features/product-expiry/constants/expiry-status-tone.constants');

afterEach(cleanup);

type NuqsOptions = NonNullable<Parameters<typeof render>[1]>['nuqs'];
type UrlUpdate = { queryString: string; options?: { shallow?: boolean } };

const tracked = messages.store.productExpiry.trackedSection;

function makeTrackedProduct(overrides: Partial<TrackedProductRow> = {}): TrackedProductRow {
  const id = overrides.id ?? 'prod-1';
  return {
    id,
    name: 'Leche',
    status: 'ACTIVE',
    activeBatchCount: 1,
    worstStatus: 'OK',
    expiryAlertDaysOverride: null,
    stockGaps: [],
    variants: [],
    batches: [
      {
        id: `batch-${id}`,
        storeId: 'store-1',
        productId: id,
        variantId: null,
        branchId: 'branch-1',
        batchCode: 'LOT-A',
        quantity: 10,
        expiryDate: new Date('2026-12-31T00:00:00Z'),
        receivedAt: new Date('2026-01-01'),
        holdStatus: null,
        branchName: 'Sucursal Norte',
        expiryStatus: 'OK' as const,
        product: { id, name: 'Leche', storeId: 'store-1', variants: [] },
        variant: null,
        branch: { id: 'branch-1', name: 'Sucursal Norte' },
        adjustments: [],
      },
    ] as unknown as TrackedProductRow['batches'],
    ...overrides,
  };
}

const PRODUCTS = Array.from({ length: 10 }, (_, index) => makeTrackedProduct({ id: `p${index}`, name: `Producto ${index}` }));
const BRANCHES = [
  { id: 'branch-1', name: 'Sucursal Norte' },
  { id: 'branch-2', name: 'Sucursal Sur' },
];

function renderSwitcher(props: { products?: TrackedProductRow[]; total?: number; page?: number } = {}, nuqs?: NuqsOptions) {
  const products = props.products ?? PRODUCTS;
  return render(
    <ExpiryListSwitcher
      trackedProducts={products}
      trackedTotal={props.total ?? products.length}
      trackedPage={props.page ?? 1}
      pageSize={10}
      trackedCount={12}
      branches={BRANCHES}
      storeId="store-1"
      subdomain="tienda"
      isOwnerOrAdmin
      canManageStock
      pendingCount={3}
      untrackedCount={4}
      untrackedList={<div data-testid="untracked-list" />}
    />,
    { nuqs },
  );
}

function renderSection(products: TrackedProductRow[], total = products.length) {
  return render(
    <ExpiryTrackedSection
      products={products}
      total={total}
      page={1}
      pageSize={10}
      isFiltered={false}
      storeId="store-1"
      subdomain="tienda"
      isOwnerOrAdmin={false}
      canManageStock
    />,
  );
}

const text = (container: HTMLElement) => (container.textContent ?? '').replace(/\s+/g, ' ');
const lastUpdate = (updates: UrlUpdate[]) => updates[updates.length - 1];

describe('the footer', () => {
  it('closes the tracked list with the total of the whole filtered list', () => {
    const { container } = renderSwitcher({ total: 12 });

    expect(text(container)).toContain('de 12 elementos');
  });

  it('closes the untracked list with its total', () => {
    const products: UntrackedProductRow[] = Array.from({ length: 2 }, (_, index) => ({
      id: `u${index}`,
      name: `Arroz ${index}`,
      status: 'ACTIVE',
    }));
    const { container } = render(
      <ExpiryUntrackedList products={products} total={12} page={2} pageSize={10} search="" subdomain="tienda" />,
    );

    expect(text(container)).toContain('de 12 elementos');
    expect(text(container)).toContain('Arroz 1');
  });

  it('shows no footer when nothing matched', () => {
    const { container } = render(
      <ExpiryUntrackedList products={[]} total={0} page={1} pageSize={10} search="xyz" subdomain="tienda" />,
    );

    expect(text(container)).not.toContain('elementos');
    expect(text(container)).toContain(messages.store.productExpiry.untrackedPanel.searchNoResults);
  });
});

describe('the toolbar writes the URL', () => {
  it('a search goes back to page 1 and refetches from the server (shallow: false)', async () => {
    const updates: UrlUpdate[] = [];
    renderSwitcher({ total: 25, page: 2 }, { searchParams: { page: '2' }, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });

    fireEvent.change(screen.getByRole('textbox', { name: tracked.searchLabel }), { target: { value: 'yog' } });

    await waitFor(() => expect(updates.length).toBeGreaterThan(0), { timeout: 2000 });
    const params = new URLSearchParams(lastUpdate(updates).queryString);
    expect(params.get('q')).toBe('yog');
    expect(params.get('page') ?? '1').toBe('1');
    expect(lastUpdate(updates).options?.shallow).toBe(false);
  });

  it('a filter of the dialog goes back to page 1 with a server render', async () => {
    const updates: UrlUpdate[] = [];
    renderSwitcher({ total: 25, page: 2 }, { searchParams: { page: '2' }, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });

    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: /Todos los estados/ }), { button: 0, ctrlKey: false });
    fireEvent.click(screen.getByRole('menuitem', { name: messages.store.productExpiry.filters.statusExpired }));

    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    const params = new URLSearchParams(lastUpdate(updates).queryString);
    expect(params.get('status')).toBe('EXPIRED');
    expect(params.get('page') ?? '1').toBe('1');
    expect(lastUpdate(updates).options?.shallow).toBe(false);
  });

  it('offers the branch filter only with more than one branch', () => {
    renderSwitcher();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));

    expect(screen.getByRole('button', { name: /Todas las sucursales/ })).toBeTruthy();
  });

  it('has no branch filter with a single branch', () => {
    render(
      <ExpiryListSwitcher
        trackedProducts={PRODUCTS}
        trackedTotal={10}
        trackedPage={1}
        pageSize={10}
        trackedCount={10}
        branches={[BRANCHES[0]]}
        storeId="store-1"
        subdomain="tienda"
        isOwnerOrAdmin
        canManageStock
        pendingCount={0}
        untrackedCount={0}
        untrackedList={null}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }));

    expect(screen.getByRole('button', { name: /Todos los estados/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Todas las sucursales/ })).toBeNull();
  });

  it('switching to the untracked list goes to page 1, keeps the search and drops the tracked filters', async () => {
    const updates: UrlUpdate[] = [];
    renderSwitcher(
      { total: 25, page: 2 },
      {
        searchParams: { page: '2', q: 'lec', status: 'EXPIRED', branch: 'branch-2', sort: 'name-desc' },
        hasMemory: true,
        onUrlUpdate: (event) => updates.push(event),
      },
    );

    fireEvent.click(screen.getByRole('button', { name: /Sin seguimiento/ }));

    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    const params = new URLSearchParams(lastUpdate(updates).queryString);
    expect(params.get('view')).toBe('untracked');
    expect(params.get('q')).toBe('lec');
    expect(params.get('page')).toBeNull();
    expect(params.get('status')).toBeNull();
    expect(params.get('branch')).toBeNull();
    expect(params.get('sort')).toBeNull();
    expect(lastUpdate(updates).options?.shallow).toBe(false);
    expect(await screen.findByTestId('untracked-list')).toBeTruthy();
  });

  it('a page change keeps the filters and goes to the server', async () => {
    const updates: UrlUpdate[] = [];
    renderSwitcher({ total: 25 }, { searchParams: { status: 'OK' }, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });

    fireEvent.click(screen.getByRole('button', { name: /siguiente/i }));

    await waitFor(() => expect(updates.length).toBeGreaterThan(0));
    const params = new URLSearchParams(lastUpdate(updates).queryString);
    expect(params.get('page')).toBe('2');
    expect(params.get('status')).toBe('OK');
    expect(lastUpdate(updates).options?.shallow).toBe(false);
  });
});

describe('the toolbar keeps its controls', () => {
  it('has the Con seguimiento / Sin seguimiento toggle with the counts and the Reportes button with its badge', () => {
    renderSwitcher();

    const trackedOption = screen.getByRole('button', { name: /Con seguimiento \(12\)/ });
    expect(trackedOption.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Sin seguimiento \(4\)/ }).getAttribute('aria-pressed')).toBe('false');
    const reports = screen.getByRole('button', { name: messages.store.productExpiry.recentReports.triggerLabel });
    expect(reports.textContent).toContain('3');
  });

  it('counts the URL filters as active filters', () => {
    renderSwitcher({}, { searchParams: { status: 'EXPIRED' } });

    expect(screen.getByText('1 filtro activo')).toBeTruthy();
  });

  it('has no Filters button in the untracked view', () => {
    renderSwitcher({}, { searchParams: { view: 'untracked' } });

    expect(screen.queryByRole('button', { name: 'Abrir filtros' })).toBeNull();
    expect(screen.getByTestId('untracked-list')).toBeTruthy();
  });
});

describe('the tracked row', () => {
  it('opens the add-lot dialog from its row action', () => {
    renderSection([makeTrackedProduct({ id: 'prod-99', name: 'Queso' })]);

    fireEvent.click(screen.getByRole('button', { name: tracked.addBatchAria }));

    expect(screen.getByTestId('create-batch-dialog').getAttribute('data-product-id')).toBe('prod-99');
  });

  it('keeps "Desactivar seguimiento" in the menu, disabled with its reason while there are active lots', async () => {
    renderSection([makeTrackedProduct({ id: 'prod-1' })]);

    fireEvent.pointerDown(screen.getByRole('button', { name: tracked.moreActionsAria }), { button: 0, ctrlKey: false });

    const item = await screen.findByRole('menuitem', { name: new RegExp(tracked.disableAria) });
    expect(item.getAttribute('aria-disabled') ?? item.getAttribute('data-disabled')).not.toBeNull();
    expect(item.getAttribute('title')).toBe(tracked.disableTooltip);
    // The reason is a visible line of the item (a disabled item gets no hover, so no tooltip)
    expect(item.textContent).toContain(tracked.disableTooltip);
  });

  it('lets a product without active lots disable its tracking', async () => {
    renderSection([makeTrackedProduct({ id: 'empty', activeBatchCount: 0, batches: [] })]);

    fireEvent.pointerDown(screen.getByRole('button', { name: tracked.moreActionsAria }), { button: 0, ctrlKey: false });

    const item = await screen.findByRole('menuitem', { name: tracked.disableAria });
    expect(item.getAttribute('data-disabled')).toBeNull();
  });

  it('gives the expand toggle the outline / icon-xs look and flips its state', () => {
    const { container } = renderSection([makeTrackedProduct({ id: 'no-lots', activeBatchCount: 0, batches: [] })]);

    const toggle = screen.getByRole('button', { name: tracked.expandAria });
    // outline → dark:bg-input/30 (ghost has no background); icon-xs → size-6 (the old fallback icon-sm was size-7)
    expect(toggle.className).toContain('dark:bg-input/30');
    expect(toggle.className).toContain('size-6');
    expect(toggle.className).not.toContain('size-7');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();

    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: tracked.collapseAria }).getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('[data-expanded="true"]')).not.toBeNull();
  });

  it('starts a product with lots unfolded', () => {
    renderSection([makeTrackedProduct({ id: 'with-lots' })]);

    expect(screen.getByRole('button', { name: tracked.collapseAria }).getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the lot expiry date as dd/MM/yyyy (the stored UTC day)', () => {
    const { container } = renderSection([makeTrackedProduct()]);

    expect(text(container)).toContain('31/12/2026');
  });

  it('says no product matches when a filtered page is empty', () => {
    render(
      <ExpiryTrackedSection
        products={[]}
        total={0}
        page={1}
        pageSize={10}
        isFiltered
        storeId="store-1"
        subdomain="tienda"
        isOwnerOrAdmin={false}
        canManageStock
      />,
    );

    expect(screen.getByTestId('expiry-tracked-empty').textContent).toContain(tracked.searchNoResults);
  });
});

describe('POS expiry warning chip', () => {
  it('shows the whole warning sentence, wrapping (not a nowrap badge)', () => {
    render(<ExpiryWarningChip expiryStatus="EXPIRED" />);

    const alert = screen.getByRole('alert');
    const sentence = screen.getByText(messages.store.pos.expiryWarning.expired);
    expect(alert.textContent).toContain(messages.store.pos.expiryWarning.expired);
    // Neither the chip nor the sentence is a nowrap / uppercase badge
    for (const element of [alert, sentence]) {
      expect(element.className).not.toContain('whitespace-nowrap');
      expect(element.className).not.toContain('uppercase');
    }
  });
});

describe('expiry statuses', () => {
  it('maps every status to its tone', () => {
    expect(EXPIRY_STATUS_TONE).toEqual({ OK: 'success', NEAR_EXPIRY: 'warning', EXPIRED: 'danger' });
  });

  it('renders a status with the StatusBadge look of its tone', () => {
    render(<ExpiryStatusBadge status="EXPIRED" />);
    const badge = screen.getByText(tracked.statusLabels.EXPIRED).closest('[data-slot="badge"]') ?? screen.getByText(tracked.statusLabels.EXPIRED);
    const className = badge.className;

    cleanup();
    render(<StatusBadge tone="danger">x</StatusBadge>);
    const reference = screen.getByText('x').closest('[data-slot="badge"]') ?? screen.getByText('x');
    expect(className).toBe(reference.className);
  });
});
