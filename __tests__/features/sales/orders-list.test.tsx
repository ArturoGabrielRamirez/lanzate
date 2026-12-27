/**
 * orders (list), on the shared list blocks
 *
 * Covers:
 * - the where of the banner count (open AND unpaid orders of the store) and the banner: nothing for
 *   0, `info` for 1 or more, the translator applied, the action that applies the payment filter
 * - who can start a sale ("Nueva venta") and the toolbar: the Orders / Withdrawals switch stays
 *   before "Nueva venta", which is the LAST control and is a link to the POS; hidden without permission
 * - the row actions in the shared order (view, print), the keyboard hooks the list handlers click,
 *   outline + icon-xs on every row button, the expand toggle (aria-controls + id, state, detail
 *   scoped with `within(expandable)`)
 * - the statuses: tones for the admin list through StatusBadge, the buyer-side variants untouched
 * - the paging: `?page=99` clamped server-side through the loader, `?pageSize=5` falls back to 10
 *   and the footer selector shows 10
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store';
import messages from '@/messages/es.json';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

// Radix pieces (the Filters dialog, the page size select) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

type OrderRow = Parameters<typeof import('@/features/sales/components/order-card-row').OrderCardRow>[0]['order'];

function makeOrder(overrides: Partial<OrderRow> = {}): OrderRow {
  return {
    id: 'ord-1',
    saleNumber: 7,
    channel: 'POS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'UNPAID',
    customerName: 'Ana Pérez',
    total: 1500,
    currency: 'ARS',
    placedAt: '2026-11-20T15:00:00.000Z',
    createdAt: '2026-11-20T14:00:00.000Z',
    itemCount: 3,
    unitCount: 5,
    paidTotal: 500,
    customerPhone: '11 1234-5678',
    customerEmail: 'ana@example.com',
    fulfillmentStatus: null,
    branchName: 'Sucursal Centro',
    hasOfflineWarnings: false,
    ...overrides,
  };
}

const allOrders = Array.from({ length: 12 }, (_, index) => makeOrder({ id: `ord-${index}`, saleNumber: index + 1 }));
const actionCalls: Array<{ page?: number; pageSize?: number }> = [];
let actionFails = false;
mock.module('@/features/sales/actions/get-store-orders.action', () => ({
  getStoreOrdersAction: async (filters: { page: number; pageSize: number }) => {
    actionCalls.push({ page: filters.page, pageSize: filters.pageSize });
    if (actionFails) return { hasError: true, payload: undefined };
    const start = (filters.page - 1) * filters.pageSize;
    return {
      hasError: false,
      payload: {
        data: allOrders.slice(start, start + filters.pageSize),
        total: allOrders.length,
        page: filters.page,
        pageSize: filters.pageSize,
        totalPages: Math.ceil(allOrders.length / filters.pageSize),
      },
    };
  },
}));

const { buildUnpaidOpenOrdersWhere } = await import('@/features/sales/utils/build-unpaid-open-orders-where');
const { buildOrdersBanner } = await import('@/features/sales/utils/build-orders-banner');
const { canStartSale } = await import('@/features/sales/utils/can-start-sale');
const { OrdersToolbar } = await import('@/features/sales/components/orders-toolbar');
const { OrderCardRow } = await import('@/features/sales/components/order-card-row');
const { OrderListContainer } = await import('@/features/sales/components/order-list-container');
const { OrderListSkeleton } = await import('@/features/sales/components/order-list-skeleton');
const { PaymentStatusBadge } = await import('@/features/sales/components/payment-status-badge');
const { OrderLifecycleBadge } = await import('@/features/sales/components/order-lifecycle-badge');
const { loadOrdersPage } = await import('@/features/sales/utils/load-orders-page');
const { parseOrderQueryParams } = await import('@/features/sales/utils/order-params');
const { lifecycleBadgeVariant, paymentBadgeVariant, lifecycleStatusTone, paymentStatusTone } = await import(
  '@/features/sales/utils/order-status-display'
);
const { StatusBadge } = await import('@/features/global/components/status-badge/status-badge');

afterEach(() => {
  cleanup();
  actionCalls.length = 0;
  actionFails = false;
});

const t = messages.orders;

function renderRow(order: OrderRow = makeOrder(), options: { isSelected?: boolean } = {}) {
  return render(<OrderCardRow order={order} subdomain="shop" isSelected={options.isSelected} />);
}

function renderContainer({
  orders = allOrders.slice(0, 10),
  total = 12,
  page = 1,
  pageSize = 10,
  hasFilters = false,
  nuqs,
}: {
  orders?: OrderRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  hasFilters?: boolean;
  nuqs?: NonNullable<Parameters<typeof render>[1]>['nuqs'];
} = {}) {
  return render(
    <OrderListContainer orders={orders} total={total} page={page} pageSize={pageSize} subdomain="shop" hasFilters={hasFilters} />,
    { nuqs },
  );
}

const rowButton = (name: string) => screen.getByRole('button', { name });

describe('buildUnpaidOpenOrdersWhere', () => {
  it('counts only the open AND unpaid orders of the store', () => {
    expect(buildUnpaidOpenOrdersWhere('store-1')).toEqual({
      storeId: 'store-1',
      lifecycleStatus: 'OPEN',
      paymentStatus: 'UNPAID',
    });
  });
});

describe('buildOrdersBanner', () => {
  it('returns null when no open order is unpaid', () => {
    expect(buildOrdersBanner(0, 'shop')).toBeNull();
  });

  it('returns an info banner when some are', () => {
    const banner = buildOrdersBanner(5, 'shop');
    expect(banner?.variant).toBe('info');
    expect(banner?.message).toBeTruthy();
  });

  it('applies the translator to the texts (with the count) and to the action label', () => {
    const banner = buildOrdersBanner(5, 'shop', (key, values) => `${key}:${values?.count ?? ''}`);
    expect(banner?.title).toBe('bannerUnpaidTitle:5');
    expect(banner?.message).toBe('bannerUnpaidMessage:5');
    expect(banner?.action?.label).toBe('bannerUnpaidAction:5');
  });

  it('links to the orders list with the open + unpaid filters applied, without the locale prefix', () => {
    const href = buildOrdersBanner(2, 'shop')?.action?.href ?? '';
    const [path, query] = href.split('?');
    expect(path).toBe('/stores/shop/orders');
    const params = new URLSearchParams(query);
    expect(params.get('paymentStatus')).toBe('UNPAID');
    expect(params.get('lifecycleStatus')).toBe('OPEN');
  });
});

describe('canStartSale', () => {
  it('lets the owner and an employee who can create orders sell', () => {
    expect(canStartSale({ isOwner: true, permissions: null })).toBe(true);
    expect(canStartSale({ isOwner: false, permissions: { can_create_orders: true } })).toBe(true);
  });

  it('does not let an employee who can only update orders sell (the POS needs can_create_orders)', () => {
    expect(canStartSale({ isOwner: false, permissions: { can_update_orders: true } })).toBe(false);
    expect(canStartSale({ isOwner: false, permissions: null })).toBe(false);
  });
});

describe('the toolbar', () => {
  const baseProps = { subdomain: 'shop', canSeeWithdrawals: true, openWithdrawals: 2, canSell: true };

  it('has the search, the Filters button, the switch and "Nueva venta"', () => {
    render(<OrdersToolbar {...baseProps} />);

    expect(screen.getByRole('textbox', { name: t.filters.searchLabel })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pedidos' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Arrepentimientos (2)' })).toBeTruthy();
    expect(screen.getByRole('link', { name: t.list.newSale })).toBeTruthy();
  });

  it('links "Nueva venta" to the POS', () => {
    render(<OrdersToolbar {...baseProps} />);

    expect(screen.getByRole('link', { name: t.list.newSale }).getAttribute('href')).toEndWith('/new-sale');
  });

  it('puts "Nueva venta" last in the row, after the Orders / Withdrawals switch', () => {
    const { container } = render(<OrdersToolbar {...baseProps} />);

    const controls = [...container.querySelectorAll('button, a')];
    const labelOf = (element: Element) => element.getAttribute('aria-label') ?? element.textContent ?? '';
    const positionOf = (name: string) => controls.findIndex((element) => labelOf(element).includes(name));

    expect(positionOf('Arrepentimientos')).toBeGreaterThan(-1);
    expect(positionOf('Pedidos')).toBeLessThan(positionOf('Arrepentimientos'));
    expect(positionOf('Arrepentimientos')).toBeLessThan(positionOf(t.list.newSale));
    expect(labelOf(controls.at(-1) as Element)).toBe(t.list.newSale);
  });

  it('hides "Nueva venta" from who cannot sell, and the switch from who cannot see withdrawals', () => {
    render(<OrdersToolbar {...baseProps} canSell={false} canSeeWithdrawals={false} />);

    expect(screen.queryByRole('link', { name: t.list.newSale })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pedidos' })).toBeNull();
    expect(screen.getByRole('textbox', { name: t.filters.searchLabel })).toBeTruthy();
  });

  it('goes back to page 1 when the search changes', async () => {
    const updates: string[] = [];
    render(<OrdersToolbar {...baseProps} />, {
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.change(screen.getByRole('textbox', { name: t.filters.searchLabel }), { target: { value: 'ana' } });

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('search')).toBe('ana');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('the row actions', () => {
  it('lists view, print and then the expand toggle, in that order', () => {
    const { container } = renderRow();

    const names = [...container.querySelectorAll('button[aria-label], a[aria-label]')].map((element) => element.getAttribute('aria-label'));
    const wanted = [t.cardRow.viewDetails, t.cardRow.printReceipt, t.cardRow.expandAria];
    const positions = wanted.map((name) => names.indexOf(name));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('carries the Enter hook on the view link, pointing at the order', () => {
    const { container } = renderRow(makeOrder(), { isSelected: true });

    const view = container.querySelector('[data-keyboard-view]') as HTMLElement;
    expect(view.getAttribute('aria-label')).toBe(t.cardRow.viewDetails);
    expect(view.getAttribute('href')).toEndWith('/stores/shop/orders/ord-1');
  });

  it('shows the I and Enter shortcut badges only on the selected row', () => {
    const previousHintMode = useKeyboardShortcutsStore.getState().hintMode;
    useKeyboardShortcutsStore.setState({ hintMode: 'inline' });
    try {
      renderRow(makeOrder(), { isSelected: true });
      expect(screen.queryByText('I')).not.toBeNull();
      expect(screen.queryByText('↵')).not.toBeNull();
      cleanup();

      renderRow(makeOrder(), { isSelected: false });
      expect(screen.queryByText('I')).toBeNull();
      expect(screen.queryByText('↵')).toBeNull();
    } finally {
      useKeyboardShortcutsStore.setState({ hintMode: previousHintMode });
    }
  });

  it('opens the receipt of the order in a new tab from the print action', () => {
    const open = spyOn(window, 'open').mockImplementation(() => null);
    renderRow();

    fireEvent.click(rowButton(t.cardRow.printReceipt));

    expect(open).toHaveBeenCalledTimes(1);
    expect(String(open.mock.calls[0][0])).toEndWith('/stores/shop/orders/ord-1/print');
    expect(open.mock.calls[0][1]).toBe('_blank');
    open.mockRestore();
  });

  it('gives every row button the outline + icon-xs look', () => {
    const { container } = renderRow();

    const elements = [
      container.querySelector('[data-keyboard-view]') as HTMLElement,
      rowButton(t.cardRow.printReceipt),
      rowButton(t.cardRow.expandAria),
    ];
    for (const element of elements) {
      const classes = element.className.split(/\s+/);
      // size-6 is icon-xs; border-primary + bg-transparent are the outline look
      for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    }
  });

  it('shows the total as money and the date as dd/MM/yyyy HH:mm', () => {
    const { container } = renderRow();

    expect(container.textContent).toContain('$ 1.500,00');
    expect(container.textContent).toContain('20/11/2026 12:00');
  });
});

describe('the expand toggle', () => {
  it('links the toggle to the expandable area it opens (aria-controls and id)', () => {
    const { container } = renderRow();

    const controls = rowButton(t.cardRow.expandAria).getAttribute('aria-controls');
    expect(controls).toBe('order-ord-1');
    expect(container.querySelector(`#${controls}`)).not.toBeNull();
  });

  it('flips its state and opens the area with the badges, items and branch', () => {
    const { container } = renderRow();

    const toggle = rowButton(t.cardRow.expandAria);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();

    fireEvent.click(toggle);

    expect(rowButton(t.cardRow.collapseAria).getAttribute('aria-expanded')).toBe('true');
    const area = container.querySelector('#order-ord-1') as HTMLElement;
    expect(area.getAttribute('data-expanded')).toBe('true');
    expect(within(area).getByText(t.lifecycleStatus.OPEN)).toBeTruthy();
    expect(within(area).getByText(t.paymentStatus.UNPAID)).toBeTruthy();
    expect(within(area).getByText(t.channel.POS)).toBeTruthy();
    expect(within(area).getAllByText('3').length).toBeGreaterThan(0);
    expect(within(area).getByText(t.cardRow.items)).toBeTruthy();
    expect(within(area).getByText('5')).toBeTruthy();
    expect(within(area).getByText(t.cardRow.units)).toBeTruthy();
    expect(within(area).getByText('Sucursal Centro')).toBeTruthy();
  });
});

describe('the statuses', () => {
  it('maps the payment status of an order to its tone', () => {
    expect(paymentStatusTone('PAID')).toBe('success');
    expect(paymentStatusTone('UNPAID')).toBe('info');
    expect(paymentStatusTone('PARTIALLY_PAID')).toBe('warning');
    expect(paymentStatusTone('PARTIALLY_REFUNDED')).toBe('warning');
    expect(paymentStatusTone('REFUNDED')).toBe('muted');
    expect(paymentStatusTone('SOMETHING_ELSE')).toBe('muted');
  });

  it('maps the lifecycle status of an order to its tone', () => {
    expect(lifecycleStatusTone('COMPLETED')).toBe('success');
    expect(lifecycleStatusTone('OPEN')).toBe('info');
    expect(lifecycleStatusTone('QUOTE')).toBe('muted');
    expect(lifecycleStatusTone('CANCELLED')).toBe('danger');
    expect(lifecycleStatusTone('SOMETHING_ELSE')).toBe('muted');
  });

  it('keeps the variants the buyer-side cards read', () => {
    expect(lifecycleBadgeVariant('COMPLETED')).toBe('success');
    expect(lifecycleBadgeVariant('OPEN')).toBe('info');
    expect(lifecycleBadgeVariant('QUOTE')).toBe('muted');
    expect(lifecycleBadgeVariant('CANCELLED')).toBe('danger');
    expect(lifecycleBadgeVariant('X')).toBe('muted');
    expect(paymentBadgeVariant('PAID')).toBe('success');
    expect(paymentBadgeVariant('UNPAID')).toBe('info');
    expect(paymentBadgeVariant('PARTIALLY_PAID')).toBe('warning');
    expect(paymentBadgeVariant('PARTIALLY_REFUNDED')).toBe('warning');
    expect(paymentBadgeVariant('REFUNDED')).toBe('muted');
    expect(paymentBadgeVariant('X')).toBe('muted');
  });

  it('renders the payment and lifecycle badges with the StatusBadge look of their tone and the i18n label', () => {
    render(
      <>
        <PaymentStatusBadge status="PARTIALLY_PAID" />
        <OrderLifecycleBadge status="CANCELLED" />
      </>,
    );
    const payment = screen.getByText(t.paymentStatus.PARTIALLY_PAID);
    const lifecycle = screen.getByText(t.lifecycleStatus.CANCELLED);

    cleanup();
    render(
      <>
        <StatusBadge tone="warning">p</StatusBadge>
        <StatusBadge tone="danger">l</StatusBadge>
      </>,
    );
    expect(payment.className).toBe(screen.getByText('p').className);
    expect(lifecycle.className).toBe(screen.getByText('l').className);
  });

  it('keeps the channel as a category badge (outline), not a status', () => {
    renderRow();
    const channel = screen.getAllByText(t.channel.POS)[0];

    cleanup();
    render(<StatusBadge tone="info">x</StatusBadge>);
    expect(channel.className).not.toBe(screen.getByText('x').className);
  });
});

describe('parseOrderQueryParams (paging)', () => {
  it('defaults to page 1 and 10 per page', () => {
    expect(parseOrderQueryParams({})).toMatchObject({ page: 1, pageSize: 10 });
  });

  it('accepts a valid page size and page', () => {
    expect(parseOrderQueryParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
  });

  it('falls back to 10 on a size that is not an option, and to page 1 on a bad page', () => {
    expect(parseOrderQueryParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseOrderQueryParams({ pageSize: 'abc' }).pageSize).toBe(10);
    expect(parseOrderQueryParams({ page: 'abc' }).page).toBe(1);
    expect(parseOrderQueryParams({ page: '0' }).page).toBe(1);
  });
});

describe('loadOrdersPage', () => {
  it('clamps a stale page past the end to the last one and returns that page (12 orders, 10 per page)', async () => {
    const loaded = await loadOrdersPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.orders).toHaveLength(2);
    expect(actionCalls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadOrdersPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.orders).toHaveLength(10);
    expect(actionCalls).toHaveLength(1);
  });

  it('reads with the page size of the URL when it is an option, and falls back to 10 when it is not', async () => {
    expect((await loadOrdersPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadOrdersPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
    expect(actionCalls.at(-1)?.pageSize).toBe(10);
  });

  it('says whether any filter is applied (search, status, payment, channel or dates)', async () => {
    expect((await loadOrdersPage('store-1', {})).hasFilters).toBe(false);
    for (const key of ['search', 'lifecycleStatus', 'paymentStatus', 'channel', 'dateFrom', 'dateTo']) {
      expect((await loadOrdersPage('store-1', { [key]: 'x' })).hasFilters).toBe(true);
    }
  });

  it('throws when the orders cannot be read, so the page shows its error state', async () => {
    actionFails = true;
    await expect(loadOrdersPage('store-1', {})).rejects.toThrow();
  });

  it('renders the clamped page with the footer on page 2, not the empty state', async () => {
    const { orders, total, page, pageSize } = await loadOrdersPage('store-1', { page: '99' });
    const { container } = renderContainer({ orders, total, page, pageSize });

    expect(screen.queryByText(t.list.noOrders)).toBeNull();
    expect(screen.getAllByRole('button', { name: t.cardRow.expandAria })).toHaveLength(2);
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });

  it('shows 10 in the footer selector when the URL asked for 5 per page', async () => {
    const { orders, total, page, pageSize } = await loadOrdersPage('store-1', { pageSize: '5' });
    renderContainer({ orders, total, page, pageSize });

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

  it('draws no footer when there is no order, only the empty state', () => {
    renderContainer({ orders: [], total: 0 });

    expect(screen.getByText(t.list.noOrders)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('says the filters matched nothing when some are applied', () => {
    renderContainer({ orders: [], total: 0, hasFilters: true });

    expect(screen.getByText(t.list.noResultsFiltered)).toBeTruthy();
  });

  it('marks the order rows with the hook the keyboard handlers click (Enter opens the detail)', () => {
    const { container } = renderContainer();

    expect(container.querySelectorAll('[data-keyboard-view]')).toHaveLength(10);
  });

  it('ends the loading state with the footer in its loading shape', () => {
    const { container } = render(<OrderListSkeleton />);

    expect(container.textContent).toContain(messages.pagination.rowsPerPage);
  });
});
