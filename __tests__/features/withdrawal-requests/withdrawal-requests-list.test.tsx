/**
 * orders/withdrawals (Retiros list), on the shared list blocks
 *
 * Covers:
 * - the toolbar: the scope switch at the left and the Orders / Withdrawals switch at the end (the
 *   same one as the orders list), no "Nueva venta" here
 * - the row: the view action through RowActions (outline + icon-xs, link to the request), the
 *   status as a StatusBadge with the tone of its map, the date as dd/MM/yyyy HH:mm, the flags kept
 * - the paging: valid page sizes only, `?page=99` clamped server-side through the loader, the
 *   footer selector showing 10 for `?pageSize=5`, the footer inside the fetched container
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

type Request = import('@/features/withdrawal-requests/types/withdrawal-admin.types').WithdrawalRequestListItem;

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    id: 'req-1',
    code: 'ARR-ABCDEFGH',
    customerName: 'Ana Pérez',
    customerEmail: 'ana@mail.com',
    status: 'RECEIVED',
    isLate: false,
    createdAt: '2026-11-25T15:00:00.000Z',
    orderId: 'order-1',
    orderNumber: 12,
    linkKind: 'VERIFIED',
    orderUnpaid: false,
    unanswered: false,
    ...overrides,
  };
}

const allRequests = Array.from({ length: 12 }, (_, index) => makeRequest({ id: `req-${index}`, code: `ARR-${index}` }));
const readCalls: Array<{ page: number; pageSize: number }> = [];
mock.module('@/features/withdrawal-requests/data/list-withdrawal-requests.data', () => ({
  listWithdrawalRequestsData: async (_storeId: string, params: { page: number; pageSize: number }) => {
    readCalls.push({ page: params.page, pageSize: params.pageSize });
    const start = (params.page - 1) * params.pageSize;
    return { data: allRequests.slice(start, start + params.pageSize), total: allRequests.length };
  },
}));

const { WithdrawalRequestRow } = await import('@/features/withdrawal-requests/components/withdrawal-request-row');
const { WithdrawalRequestListContainer } = await import('@/features/withdrawal-requests/components/withdrawal-request-list-container');
const { WithdrawalRequestsToolbar } = await import('@/features/withdrawal-requests/components/withdrawal-requests-toolbar');
const { WithdrawalRequestsSkeleton } = await import('@/features/withdrawal-requests/components/withdrawal-requests-skeleton');
const { WithdrawalStatusBadge } = await import('@/features/withdrawal-requests/components/withdrawal-status-badge');
const { OrdersViewToggle } = await import('@/features/withdrawal-requests/components/orders-view-toggle');
const { WITHDRAWAL_STATUS_TONE } = await import('@/features/withdrawal-requests/constants/withdrawal-status-tone.constants');
const { loadWithdrawalRequestsPage } = await import('@/features/withdrawal-requests/utils/load-withdrawal-requests-page');
const { parseWithdrawalListParams } = await import('@/features/withdrawal-requests/utils/parse-withdrawal-list-params');
const { StatusBadge } = await import('@/features/global/components/status-badge/status-badge');

afterEach(() => {
  cleanup();
  readCalls.length = 0;
});

const t = messages.orders.withdrawals;

function renderContainer({
  requests = allRequests.slice(0, 10),
  total = 12,
  page = 1,
  pageSize = 10,
  scope = 'all' as const,
  nuqs,
}: {
  requests?: Request[];
  total?: number;
  page?: number;
  pageSize?: number;
  scope?: 'all' | 'linked' | 'unlinked';
  nuqs?: NonNullable<Parameters<typeof render>[1]>['nuqs'];
} = {}) {
  return render(
    <WithdrawalRequestListContainer requests={requests} total={total} page={page} pageSize={pageSize} scope={scope} subdomain="shop" />,
    { nuqs },
  );
}

describe('the toolbar', () => {
  const toggle = <OrdersViewToggle subdomain="shop" active="withdrawals" openWithdrawals={3} />;

  it('has the scope switch and the Orders / Withdrawals switch, and no "Nueva venta"', () => {
    render(<WithdrawalRequestsToolbar viewToggle={toggle} />);

    expect(screen.getByRole('button', { name: t.scope.all })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.scope.linked })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.scope.unlinked })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pedidos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Arrepentimientos (3)' })).toBeTruthy();
    expect(screen.queryByText(messages.orders.list.newSale)).toBeNull();
  });

  it('puts the Orders / Withdrawals switch after the scope switch, at the end of the row', () => {
    const { container } = render(<WithdrawalRequestsToolbar viewToggle={toggle} />);

    const labels = [...container.querySelectorAll('button')].map((button) => button.textContent);
    expect(labels).toEqual([t.scope.all, t.scope.linked, t.scope.unlinked, 'Pedidos', 'Arrepentimientos (3)']);
  });

  it('goes back to page 1 when the scope changes', async () => {
    const updates: string[] = [];
    render(<WithdrawalRequestsToolbar viewToggle={toggle} />, {
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.click(screen.getByRole('button', { name: t.scope.linked }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('scope')).toBe('linked');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('the row', () => {
  it('shows the view action as an outline + icon-xs link to the request', () => {
    const { container } = render(<WithdrawalRequestRow request={makeRequest()} subdomain="shop" />);

    const view = container.querySelector('[data-keyboard-view]') as HTMLElement;
    expect(view.getAttribute('aria-label')).toBe(messages.global.actions.viewDetails);
    expect(view.getAttribute('href')).toEndWith('/stores/shop/orders/withdrawals/req-1');
    const classes = view.className.split(/\s+/);
    for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    expect(classes).not.toContain('hover:bg-accent');
  });

  it('shows the date as dd/MM/yyyy HH:mm in the store time zone', () => {
    const { container } = render(<WithdrawalRequestRow request={makeRequest()} subdomain="shop" />);

    expect(container.textContent).toContain('25/11/2026 12:00');
  });

  it('keeps the flags that need attention', () => {
    render(
      <WithdrawalRequestRow
        request={makeRequest({ unanswered: true, isLate: true, orderUnpaid: true, linkKind: 'EMAIL_MISMATCH' })}
        subdomain="shop"
      />,
    );

    for (const flag of [t.flags.unanswered, t.flags.late, t.flags.orderUnpaid, t.flags.emailMismatch]) {
      expect(screen.getByText(flag)).toBeTruthy();
    }
  });
});

describe('the status', () => {
  it('maps every state of a request to its tone', () => {
    expect(WITHDRAWAL_STATUS_TONE).toEqual({
      RECEIVED: 'warning',
      IN_PROGRESS: 'info',
      RESOLVED: 'success',
      REJECTED: 'danger',
    });
  });

  it('renders the badge with the StatusBadge look of its tone and the i18n label', () => {
    render(<WithdrawalStatusBadge status="REJECTED" />);
    const badge = screen.getByText(t.status.REJECTED);

    cleanup();
    render(<StatusBadge tone="danger">x</StatusBadge>);
    expect(badge.className).toBe(screen.getByText('x').className);
  });
});

describe('parseWithdrawalListParams (paging)', () => {
  it('defaults to page 1 and 10 per page', () => {
    expect(parseWithdrawalListParams({})).toMatchObject({ page: 1, pageSize: 10 });
  });

  it('accepts a valid page size and falls back to 10 on one that is not an option', () => {
    expect(parseWithdrawalListParams({ pageSize: '25' }).pageSize).toBe(25);
    expect(parseWithdrawalListParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseWithdrawalListParams({ pageSize: '100000' }).pageSize).toBe(10);
  });
});

describe('loadWithdrawalRequestsPage', () => {
  it('clamps a stale page past the end to the last one and returns that page (12 requests, 10 per page)', async () => {
    const loaded = await loadWithdrawalRequestsPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.requests).toHaveLength(2);
    expect(readCalls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadWithdrawalRequestsPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.requests).toHaveLength(10);
    expect(readCalls).toHaveLength(1);
  });

  it('reads with the page size of the URL when it is an option, and falls back to 10 when it is not', async () => {
    expect((await loadWithdrawalRequestsPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadWithdrawalRequestsPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
  });

  it('returns the scope of the URL', async () => {
    expect((await loadWithdrawalRequestsPage('store-1', { scope: 'linked' })).scope).toBe('linked');
  });

  it('renders the clamped page with the footer on page 2, not the empty state', async () => {
    const { requests, total, page, pageSize, scope } = await loadWithdrawalRequestsPage('store-1', { page: '99' });
    const { container } = renderContainer({ requests, total, page, pageSize, scope });

    expect(screen.queryByText(t.empty.title)).toBeNull();
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });

  it('shows 10 in the footer selector when the URL asked for 5 per page', async () => {
    const { requests, total, page, pageSize, scope } = await loadWithdrawalRequestsPage('store-1', { pageSize: '5' });
    renderContainer({ requests, total, page, pageSize, scope });

    expect(screen.getByRole('combobox').textContent).toBe('10');
  });
});

describe('the list and its footer', () => {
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

  it('draws no footer when there is no request, only the empty state', () => {
    renderContainer({ requests: [], total: 0 });

    expect(screen.getByText(t.empty.title)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('says there is nothing for the scope when a scope is applied', () => {
    renderContainer({ requests: [], total: 0, scope: 'linked' });

    expect(screen.getByText(t.empty.filtered)).toBeTruthy();
  });

  it('ends the loading state with the footer in its loading shape', () => {
    const { container } = render(<WithdrawalRequestsSkeleton />);

    expect(container.textContent).toContain(messages.pagination.rowsPerPage);
  });
});
