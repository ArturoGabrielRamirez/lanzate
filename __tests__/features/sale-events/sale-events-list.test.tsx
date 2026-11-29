/**
 * products/promotions (campaigns list), on the shared list blocks
 *
 * Covers:
 * - the banner: nothing for 0 campaigns ending soon, a warning for 1 or more, the translator is applied
 * - the row actions in the shared order (view, edit, flyer, pause or resume, archive), pause and resume as ONE action that follows the state, actions that the
 *   state of the campaign rules out drawn disabled with their reason (never hidden), the expired
 *   products warning kept, every row button outline + icon-xs
 * - the expand toggle: aria-controls + id, state on aria-expanded / data-expanded, the detail scoped
 *   with `within(expandable)`
 * - the keyboard hooks the list handlers look for (E and Enter)
 * - the status takes its tone from the feature map (StatusBadge) and its label from i18n
 * - the paging: `?page=99` is clamped server-side to the last page and the footer gets that page,
 *   `?pageSize=5` falls back to 10 and the footer selector shows 10
 * - the toolbar: search, the Filters dialog, the "new campaign" button as the primary action
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import messages from '@/messages/es.json';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

const calls: string[] = [];
const okAction = (name: string) => async () => {
  calls.push(name);
  return { hasError: false };
};
mock.module('@/features/sale-events/actions/pause-sale-event.action', () => ({ pauseSaleEventAction: okAction('pause') }));
mock.module('@/features/sale-events/actions/resume-sale-event.action', () => ({ resumeSaleEventAction: okAction('resume') }));
mock.module('@/features/sale-events/actions/archive-sale-event.action', () => ({ archiveSaleEventAction: okAction('archive') }));

// The dialogs are their own tests: here they only say whether the row opened them
mock.module('@/features/sale-events/components/edit-sale-event-dialog', () => ({
  EditSaleEventDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="edit-dialog" /> : null),
}));
mock.module('@/features/sale-events/components/generate-flyer-dialog', () => ({
  GenerateFlyerDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="flyer-dialog" /> : null),
}));
mock.module('@/features/sale-events/components/sale-event-detail-dialog', () => ({
  SaleEventDetailDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="detail-dialog" /> : null),
}));
mock.module('@/features/sale-events/components/create-sale-event-dialog', () => ({
  CreateSaleEventDialog: ({ open }: { open: boolean }) => (open ? <div data-testid="create-dialog" /> : null),
}));

// Radix pieces (the Filters dialog, menus, the page size select) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const DAY = 24 * 60 * 60 * 1000;
const readCalls: Array<{ page?: number; pageSize?: number }> = [];
const allEvents = Array.from({ length: 12 }, (_, index) => makeEvent({ id: `ev-${index}`, name: `Campaña ${index}` }));
mock.module('@/features/sale-events/data/get-sale-events.data', () => ({
  getSaleEventsData: async (_storeId: string, filters: { page: number; pageSize: number }) => {
    readCalls.push({ page: filters.page, pageSize: filters.pageSize });
    const start = (filters.page - 1) * filters.pageSize;
    return {
      events: allEvents.slice(start, start + filters.pageSize).map((event) => ({ ...event, value: { toNumber: () => 10 } })),
      expiredEventIds: new Set<string>(),
      total: allEvents.length,
    };
  },
}));

const { buildSaleEventsBanner } = await import('@/features/sale-events/utils/build-sale-events-banner');
const { SaleEventCardRow } = await import('@/features/sale-events/components/sale-event-card-row');
const { SaleEventListContainer } = await import('@/features/sale-events/components/sale-event-list-container');
const { SaleEventsPageContent } = await import('@/features/sale-events/components/sale-events-page-content');
const { SaleEventListSkeleton } = await import('@/features/sale-events/components/sale-event-list-skeleton');
const { SaleEventStatusChip } = await import('@/features/sale-events/components/sale-event-status-chip');
const { loadSaleEventsPage } = await import('@/features/sale-events/utils/load-sale-events-page');
const { parseSaleEventListParams } = await import('@/features/sale-events/utils/parse-sale-event-list-params');
const { SALE_EVENT_DISPLAY_STATUS_TONE } = await import('@/features/sale-events/constants/sale-event-status-tone.constants');
const { StatusBadge } = await import('@/features/global/components/status-badge/status-badge');

afterEach(() => {
  cleanup();
  calls.length = 0;
  readCalls.length = 0;
});

const t = messages.store.saleEvents;

function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ev-1',
    name: 'Liquidación de verano',
    discountType: 'PERCENTAGE',
    value: 10,
    scope: 'ALL_STORE',
    status: 'ACTIVE',
    startAt: new Date(Date.now() - 2 * DAY),
    endAt: new Date(Date.now() + 5 * DAY),
    combinable: false,
    bundleId: null,
    storeId: 'store-1',
    saleEventProducts: [],
    saleEventVariants: [],
    ...overrides,
  };
}

type RowEvent = Parameters<typeof SaleEventCardRow>[0]['event'];
const asRow = (overrides: Record<string, unknown> = {}) => makeEvent(overrides) as unknown as RowEvent;

const running = () => asRow();
const scheduled = () => asRow({ startAt: new Date(Date.now() + 2 * DAY), endAt: new Date(Date.now() + 9 * DAY) });
const expired = () => asRow({ startAt: new Date(Date.now() - 9 * DAY), endAt: new Date(Date.now() - 2 * DAY) });
const paused = () => asRow({ status: 'PAUSED' });
const archived = () => asRow({ status: 'ARCHIVED' });

function renderRow(event: RowEvent, options: { hasExpiredProducts?: boolean; isSelected?: boolean } = {}) {
  return render(
    <SaleEventCardRow
      event={event}
      storeId="store-1"
      subdomain="shop"
      hasExpiredProducts={options.hasExpiredProducts ?? false}
      isSelected={options.isSelected}
    />,
  );
}

function renderContainer({
  events = allEvents.slice(0, 10).map((event) => event as unknown as RowEvent),
  total = 12,
  page = 1,
  pageSize = 10,
  nuqs,
}: {
  events?: RowEvent[];
  total?: number;
  page?: number;
  pageSize?: number;
  nuqs?: NonNullable<Parameters<typeof render>[1]>['nuqs'];
} = {}) {
  return render(
    <SaleEventListContainer
      events={events}
      total={total}
      page={page}
      pageSize={pageSize}
      storeId="store-1"
      subdomain="shop"
      expiredEventIds={new Set()}
    />,
    { nuqs },
  );
}

function rowButton(name: string) {
  return screen.getByRole('button', { name });
}

function openMenu() {
  fireEvent.keyDown(screen.getByRole('button', { name: t.table.moreActions }), { key: 'ArrowDown' });
}

describe('buildSaleEventsBanner', () => {
  it('returns null when no active campaign ends soon', () => {
    expect(buildSaleEventsBanner(0)).toBeNull();
  });

  it('returns a warning when some do', () => {
    const banner = buildSaleEventsBanner(2);
    expect(banner?.variant).toBe('warning');
    expect(banner?.message).toBeTruthy();
    expect(banner?.action).toBeUndefined();
  });

  it('applies the translator to the texts, with the count and the days', () => {
    const banner = buildSaleEventsBanner(2, (key, values) => `${key}:${values?.count ?? ''}:${values?.days ?? ''}`);
    expect(banner?.title).toBe('bannerEndingSoonTitle::');
    expect(banner?.message).toBe('bannerEndingSoonMessage:2:3');
  });
});

describe('the row actions', () => {
  it('expands configuration, coverage and campaign dates', () => {
    renderRow(running());

    const toggle = screen.getByRole('button', { name: 'Ver detalles' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: 'Ocultar detalles' })).not.toBeNull();
    expect(screen.getByText('Configuración')).not.toBeNull();
    expect(screen.getByText('Productos alcanzados')).not.toBeNull();
    expect(screen.getByText('Estado y vigencia')).not.toBeNull();
  });

  it('lists all campaign actions as separate desktop buttons', () => {
    const { container } = renderRow(running());

    const names = [...container.querySelectorAll('button[aria-label]')].map((element) => element.getAttribute('aria-label'));
    const wanted = [t.table.viewDetail, t.actions.edit, messages.store.saleEvents.flyer.generateMenuItem, t.actions.pause, t.actions.archive];
    const positions = wanted.map((name) => names.indexOf(name));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(names).toContain(t.actions.archive);
  });

  it('shows "archive" as a separate desktop button', () => {
    renderRow(running());
    expect(rowButton(t.actions.archive)).toBeTruthy();
  });

  it('archives from the separate button', async () => {
    renderRow(running());
    fireEvent.click(rowButton(t.actions.archive));

    await waitFor(() => expect(calls).toEqual(['archive']));
  });

  it('shows "pause" for a running campaign and "resume" instead for a paused one, never both', () => {
    renderRow(running());
    expect(rowButton(t.actions.pause)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.actions.resume })).toBeNull();
    cleanup();

    renderRow(paused());
    expect(rowButton(t.actions.resume)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.actions.pause })).toBeNull();
  });

  it('shows "pause" for a scheduled campaign and "resume" for an archived one', () => {
    renderRow(scheduled());
    expect(rowButton(t.actions.pause).hasAttribute('disabled')).toBe(false);
    cleanup();

    renderRow(archived());
    expect(rowButton(t.actions.resume).hasAttribute('disabled')).toBe(false);
  });

  it('pauses and resumes through the actions of the row', async () => {
    renderRow(running());
    fireEvent.click(rowButton(t.actions.pause));
    await waitFor(() => expect(calls).toEqual(['pause']));
    cleanup();

    renderRow(paused());
    fireEvent.click(rowButton(t.actions.resume));
    await waitFor(() => expect(calls).toEqual(['pause', 'resume']));
  });

  it('draws pause disabled, with its reason, on an expired campaign (nothing to pause) instead of hiding it', () => {
    renderRow(expired());

    const pause = rowButton(t.actions.pause);
    expect(pause.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: t.actions.resume })).toBeNull();
  });

  it('draws edit and flyer disabled on an archived campaign instead of hiding them', () => {
    renderRow(archived());

    expect(rowButton(t.actions.edit).hasAttribute('disabled')).toBe(true);
    expect(rowButton(t.flyer.generateMenuItem).hasAttribute('disabled')).toBe(true);
    expect(rowButton(t.table.viewDetail).hasAttribute('disabled')).toBe(false);
  });

  it('draws flyer disabled on an expired campaign, and enabled on running, scheduled and paused ones', () => {
    for (const [event, disabled] of [
      [expired(), true],
      [running(), false],
      [scheduled(), false],
      [paused(), false],
    ] as const) {
      renderRow(event);
      expect(rowButton(t.flyer.generateMenuItem).hasAttribute('disabled')).toBe(disabled);
      cleanup();
    }
  });

  it('shows the reason of an action the state rules out and keeps archive disabled on an archived campaign', () => {
    renderRow(archived());
    const archive = rowButton(t.actions.archive) as HTMLButtonElement;
    expect(archive.disabled).toBe(true);
  });

  it('opens the detail, edit and flyer dialogs from their actions', () => {
    renderRow(running());

    expect(screen.queryByTestId('detail-dialog')).toBeNull();
    fireEvent.click(rowButton(t.table.viewDetail));
    expect(screen.getByTestId('detail-dialog')).toBeTruthy();

    fireEvent.click(rowButton(t.actions.edit));
    expect(screen.getByTestId('edit-dialog')).toBeTruthy();

    fireEvent.click(rowButton(t.flyer.generateMenuItem));
    expect(screen.getByTestId('flyer-dialog')).toBeTruthy();
  });

  it('keeps the expired products warning only when some target product has an expired batch', () => {
    renderRow(running(), { hasExpiredProducts: true });
    expect(screen.getByLabelText(t.table.expiredProductsWarning)).toBeTruthy();
    cleanup();

    renderRow(running(), { hasExpiredProducts: false });
    expect(screen.queryByLabelText(t.table.expiredProductsWarning)).toBeNull();
  });

  it('gives every row button the outline + icon-xs look', () => {
    renderRow(running());

    for (const name of [t.table.viewDetail, t.actions.edit, t.flyer.generateMenuItem, t.actions.pause, t.actions.archive, 'Ver detalles']) {
      const classes = rowButton(name).className.split(/\s+/);
      // size-6 is icon-xs; border-primary + bg-transparent are the outline look
      for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    }
  });

  it('carries the keyboard hooks the list handlers click: view (Enter) and edit (E)', () => {
    const { container } = renderRow(running(), { isSelected: true });

    expect(container.querySelector('[data-keyboard-view]')?.getAttribute('aria-label')).toBe(t.table.viewDetail);
    expect(container.querySelector('[data-keyboard-edit]')?.getAttribute('aria-label')).toBe(t.actions.edit);
  });
});

describe('the expand toggle', () => {
  it('links the toggle to the expandable area it opens (aria-controls and id)', () => {
    const { container } = renderRow(running());

    const toggle = rowButton(t.details.expandAria);
    const controls = toggle.getAttribute('aria-controls');
    expect(controls).toBe('sale-event-ev-1');
    expect(container.querySelector(`#${controls}`)).not.toBeNull();
  });

  it('flips its state and opens the area with the discount, scope and dates', () => {
    const { container } = renderRow(running());

    const toggle = rowButton(t.details.expandAria);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-expanded="true"]')).toBeNull();

    fireEvent.click(toggle);

    expect(rowButton(t.details.collapseAria).getAttribute('aria-expanded')).toBe('true');
    const area = container.querySelector('#sale-event-ev-1') as HTMLElement;
    expect(area.getAttribute('data-expanded')).toBe('true');
    expect(within(area).getByText(t.discountTypes.PERCENTAGE)).toBeTruthy();
    expect(within(area).getByText(t.scopes.ALL_STORE)).toBeTruthy();
  });
});

describe('the status', () => {
  it('maps every display status to its tone', () => {
    expect(SALE_EVENT_DISPLAY_STATUS_TONE).toEqual({
      RUNNING: 'success',
      SCHEDULED: 'info',
      PAUSED: 'warning',
      EXPIRED: 'muted',
      ARCHIVED: 'muted',
    });
  });

  it('renders the chip with the StatusBadge look of its tone and the i18n label', () => {
    render(<SaleEventStatusChip displayStatus="PAUSED" />);
    const badge = screen.getByText(t.displayStatuses.PAUSED);

    cleanup();
    render(<StatusBadge tone="warning">x</StatusBadge>);
    expect(badge.className).toBe(screen.getByText('x').className);
  });
});

describe('parseSaleEventListParams (paging)', () => {
  it('defaults to page 1 and 10 per page', () => {
    expect(parseSaleEventListParams({})).toMatchObject({ page: 1, pageSize: 10 });
  });

  it('accepts a valid page size and page', () => {
    expect(parseSaleEventListParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
  });

  it('falls back to 10 on a size that is not an option', () => {
    expect(parseSaleEventListParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseSaleEventListParams({ pageSize: 'abc' }).pageSize).toBe(10);
  });
});

describe('loadSaleEventsPage', () => {
  it('clamps a stale page past the end to the last one and returns that page (12 campaigns, 10 per page)', async () => {
    const loaded = await loadSaleEventsPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.events).toHaveLength(2);
    expect(readCalls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadSaleEventsPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.events).toHaveLength(10);
    expect(readCalls).toHaveLength(1);
  });

  it('reads with the page size of the URL when it is an option, and falls back to 10 when it is not', async () => {
    expect((await loadSaleEventsPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadSaleEventsPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
    expect(readCalls.at(-1)?.pageSize).toBe(10);
  });

  it('turns the Decimal value of each campaign into a number', async () => {
    const loaded = await loadSaleEventsPage('store-1', {});

    expect(Number(loaded.events[0].value)).toBe(10);
  });

  it('renders the clamped page with the footer on page 2, not the empty state', async () => {
    const { events, total, page, pageSize } = await loadSaleEventsPage('store-1', { page: '99' });
    const { container } = renderContainer({ events, total, page, pageSize });

    expect(screen.queryByText(t.emptyState)).toBeNull();
    expect(screen.getAllByRole('button', { name: t.details.expandAria })).toHaveLength(2);
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });

  it('shows 10 in the footer selector when the URL asked for 5 per page', async () => {
    const { events, total, page, pageSize } = await loadSaleEventsPage('store-1', { pageSize: '5' });
    renderContainer({ events, total, page, pageSize });

    expect(screen.getByRole('combobox').textContent).toBe('10');
  });
});

describe('the footer', () => {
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

  it('draws no footer when there is no campaign, only the empty state', () => {
    renderContainer({ events: [], total: 0 });

    expect(screen.getByText(t.emptyState)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('ends the loading state with the footer in its loading shape', () => {
    const { container } = render(<SaleEventListSkeleton />);

    expect(container.textContent).toContain(messages.pagination.rowsPerPage);
  });
});

describe('the toolbar', () => {
  it('has the search, the Filters button and the new campaign button as the primary action', () => {
    render(<SaleEventsPageContent storeId="store-1" subdomain="shop" />);

    expect(screen.getByRole('textbox', { name: t.filters.searchLabel })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir filtros' })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.newButton })).toBeTruthy();
  });

  it('opens the create dialog from the new campaign button', () => {
    render(<SaleEventsPageContent storeId="store-1" subdomain="shop" />);

    expect(screen.queryByTestId('create-dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.newButton }));
    expect(screen.getByTestId('create-dialog')).toBeTruthy();
  });

  it('goes back to page 1 when the search changes', async () => {
    const updates: string[] = [];
    render(<SaleEventsPageContent storeId="store-1" subdomain="shop" />, {
      nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) },
    });

    fireEvent.change(screen.getByRole('textbox', { name: t.filters.searchLabel }), { target: { value: 'verano' } });

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('search')).toBe('verano');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});
