/**
 * history (activity log list), on the shared list blocks
 *
 * Covers:
 * - the toolbar: search, the Filters dialog with every old control (type, from, to), the
 *   active-filters badge and, in `trailing`, the "Exportar CSV" button wired to the CURRENT URL
 *   filters; a filter change goes back to page 1
 * - the row: view detail + expand are outline / icon-xs, the expand toggle links to its area
 *   (aria-controls + id), flips its state, and the detail is read scoped with `within(expandable)`;
 *   the entity badge stays a category Badge; the full date is `dd/MM/yyyy HH:mm`
 * - the paging: `?page=99` clamped server-side through the loader (sliced mock), `?pageSize=5`
 *   falls back to 10 and the footer selector shows 10, the page size writes the URL and resets the page
 * - the skeleton ends with the footer in its loading shape, and has the toolbar slots
 *
 * Rendered with the real Spanish messages and nuqs' testing adapter (render-with-intl).
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import type { ActivityLogEntry } from '@/features/activity-log/types';
import messages from '@/messages/es.json';

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }));

// Radix pieces (the Filters dialog, the page size select) ask for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

function makeEntry(id: string, overrides: Partial<ActivityLogEntry> = {}): ActivityLogEntry {
  return {
    id,
    userId: 'user-1',
    storeId: 'store-1',
    action: 'ORDER_CREATED',
    entityType: 'ORDER',
    entityId: `entity-${id}`,
    details: `Details for ${id}`,
    metadata: null,
    ipAddress: null,
    userAgent: null,
    createdAt: new Date('2026-11-13T21:00:00Z'),
    user: { email: 'owner@test.com', username: 'owner', isAnonymized: false },
    entityName: '#0023',
    ...overrides,
  };
}

const allEntries = Array.from({ length: 12 }, (_, index) => makeEntry(`e${index}`));
const actionCalls: Array<{ page?: number; pageSize?: number }> = [];
let actionFails = false;
mock.module('@/features/activity-log/actions/get-activity-logs.action', () => ({
  getActivityLogsAction: async (input: { page: number; pageSize: number }) => {
    actionCalls.push({ page: input.page, pageSize: input.pageSize });
    if (actionFails) return { hasError: true, payload: undefined };
    const start = (input.page - 1) * input.pageSize;
    return { hasError: false, payload: { entries: allEntries.slice(start, start + input.pageSize), total: allEntries.length } };
  },
}));

const exportAction = mock(async (_storeId: string, _filters: object) => ({ error: 'stop before the download' }));
mock.module('@/features/activity-log/actions/export-activity-log-csv.action', () => ({ exportActivityLogCsvAction: exportAction }));

const { ActivityLogCardRow } = await import('@/features/activity-log/components/activity-log-card-row');
const { ActivityLogContainer } = await import('@/features/activity-log/components/activity-log-container');
const { ActivityLogExportButton } = await import('@/features/activity-log/components/activity-log-export-button');
const { ActivityLogFilters } = await import('@/features/activity-log/components/activity-log-filters');
const { ActivityLogSkeleton } = await import('@/features/activity-log/components/activity-log-skeleton');
const { loadActivityLogPage } = await import('@/features/activity-log/utils/load-activity-log-page');
const { parseActivityLogParams } = await import('@/features/activity-log/utils/params');

afterEach(() => {
  cleanup();
  actionCalls.length = 0;
  actionFails = false;
  exportAction.mockClear();
});

const t = messages.activityLog;
const g = messages.global;

type NuqsOptions = NonNullable<Parameters<typeof render>[1]>['nuqs'];

function renderRow(entry: ActivityLogEntry = makeEntry('a')) {
  return render(<ActivityLogCardRow entry={entry} subdomain="shop" />);
}

function renderContainer({
  entries = allEntries.slice(0, 10),
  total = 12,
  page = 1,
  pageSize = 10,
  nuqs,
}: { entries?: ActivityLogEntry[]; total?: number; page?: number; pageSize?: number; nuqs?: NuqsOptions } = {}) {
  return render(
    <ActivityLogContainer initialEntries={entries} initialTotal={total} page={page} pageSize={pageSize} subdomain="shop" />,
    { nuqs },
  );
}

function renderToolbar(nuqs?: NuqsOptions) {
  return render(<ActivityLogFilters trailing={<ActivityLogExportButton storeId="store-1" />} />, { nuqs });
}

describe('the toolbar', () => {
  it('has the search, the Filters button and the export button in the trailing slot', () => {
    renderToolbar();

    expect(screen.getByLabelText(t.filters.searchLabel)).toBeTruthy();
    expect(screen.getByRole('button', { name: g.filtersDialog.buttonAria })).toBeTruthy();
    expect(screen.getByRole('button', { name: t.export.label })).toBeTruthy();
  });

  it('keeps every filter control inside the Filters dialog (type, from, to)', async () => {
    renderToolbar();

    fireEvent.click(screen.getByRole('button', { name: g.filtersDialog.buttonAria }));

    expect(await screen.findByText(t.filters.typeLabel)).toBeTruthy();
    expect(screen.getByLabelText(t.filters.dateFromLabel)).toBeTruthy();
    expect(screen.getByLabelText(t.filters.dateToLabel)).toBeTruthy();
  });

  it('shows the active-filters badge when a filter is on', () => {
    renderToolbar({ searchParams: { entityType: 'ORDER' } });

    expect(screen.getByRole('button', { name: g.activeFilters.clearAria })).toBeTruthy();
  });

  it('goes back to page 1 when a filter changes', async () => {
    const updates: string[] = [];
    renderToolbar({ searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) });

    fireEvent.click(screen.getByRole('button', { name: g.filtersDialog.buttonAria }));
    fireEvent.change(await screen.findByLabelText(t.filters.dateFromLabel), { target: { value: '2026-11-10' } });

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('dateFrom')).toBe('2026-11-10');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('the export button', () => {
  it('exports with the CURRENT filters of the URL (search, type and the date range)', async () => {
    render(<ActivityLogExportButton storeId="store-1" />, {
      nuqs: { searchParams: { search: 'pago', entityType: 'ORDER', dateFrom: '2026-11-01', dateTo: '2026-11-30', page: '4' } },
    });

    fireEvent.click(screen.getByRole('button', { name: t.export.label }));

    await waitFor(() => expect(exportAction).toHaveBeenCalledTimes(1));
    expect(exportAction.mock.calls[0]).toEqual(['store-1', { search: 'pago', entityType: 'ORDER', dateFrom: '2026-11-01', dateTo: '2026-11-30' }]);
  });

  it('exports with empty filters when the URL has none', async () => {
    render(<ActivityLogExportButton storeId="store-1" />);

    fireEvent.click(screen.getByRole('button', { name: t.export.label }));

    await waitFor(() => expect(exportAction).toHaveBeenCalledTimes(1));
    expect(exportAction.mock.calls[0]).toEqual(['store-1', {}]);
  });
});

describe('the row', () => {
  it('gives the view and expand buttons the outline + icon-xs look', () => {
    renderRow();

    const elements = [
      screen.getByRole('link', { name: t.viewDetailTooltip }),
      screen.getByRole('button', { name: g.actions.expand }),
    ];
    for (const element of elements) {
      const classes = element.className.split(/\s+/);
      // size-6 is icon-xs; border-primary + bg-transparent are the outline look
      for (const cls of ['size-6', 'border', 'border-primary', 'bg-transparent']) expect(classes).toContain(cls);
    }
  });

  it('links the toggle to the expandable area it opens (aria-controls and id)', () => {
    const { container } = renderRow();

    const controls = screen.getByRole('button', { name: g.actions.expand }).getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    expect(container.querySelector(`#${controls}`)).not.toBeNull();
  });

  it('flips its state and opens the area with the entity and the detail', () => {
    const { container } = renderRow(makeEntry('a', { entityName: 'Pedido Ana' }));

    const toggle = screen.getByRole('button', { name: g.actions.expand });
    const area = container.querySelector(`#${toggle.getAttribute('aria-controls')}`) as HTMLElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(area.getAttribute('data-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(screen.getByRole('button', { name: g.actions.collapse }).getAttribute('aria-expanded')).toBe('true');
    expect(area.getAttribute('data-expanded')).toBe('true');
    expect(within(area).getByText('Pedido Ana')).toBeTruthy();
    expect(within(area).getByText('Details for a')).toBeTruthy();
    expect(within(area).getByText(t.entityTypes.ORDER)).toBeTruthy();
  });

  it('links the view button to the admin screen of the entity', () => {
    renderRow(makeEntry('a', { entityId: 'ord-9' }));

    expect(screen.getByRole('link', { name: t.viewDetailTooltip }).getAttribute('href')).toContain('/stores/shop/orders/ord-9');
  });

  it('keeps the entity type as a category Badge (its ORDER color, not a status tone) and the time machine-readable', () => {
    const { container } = renderRow();

    // The `info` Badge variant of ORDER (a StatusBadge would use the status tone classes)
    const badge = screen.getAllByText(t.entityTypes.ORDER)[0];
    expect(badge.className).toContain('bg-blue-500/10');
    expect(container.querySelector('time')?.getAttribute('dateTime')).toBe('2026-11-13T21:00:00.000Z');
  });
});

describe('the paging', () => {
  it('reads page and page size with the shared parser: a size that is not an option is 10, a bad page is 1', () => {
    expect(parseActivityLogParams({})).toMatchObject({ page: 1, pageSize: 10 });
    expect(parseActivityLogParams({ page: '3', pageSize: '25' })).toMatchObject({ page: 3, pageSize: 25 });
    expect(parseActivityLogParams({ pageSize: '5' }).pageSize).toBe(10);
    expect(parseActivityLogParams({ page: '3abc' }).page).toBe(1);
    expect(parseActivityLogParams({ page: '0' }).page).toBe(1);
  });

  it('clamps a stale page past the end to the last one and returns that page (12 entries, 10 per page)', async () => {
    const loaded = await loadActivityLogPage('store-1', { page: '99' });

    expect(loaded.page).toBe(2);
    expect(loaded.entries).toHaveLength(2);
    expect(actionCalls.at(-1)?.page).toBe(2);
  });

  it('keeps an existing page as it is, with one read', async () => {
    const loaded = await loadActivityLogPage('store-1', { page: '1' });

    expect(loaded.page).toBe(1);
    expect(loaded.entries).toHaveLength(10);
    expect(actionCalls).toHaveLength(1);
  });

  it('reads with the page size of the URL when it is an option, and falls back to 10 when it is not', async () => {
    expect((await loadActivityLogPage('store-1', { pageSize: '25' })).pageSize).toBe(25);
    expect((await loadActivityLogPage('store-1', { pageSize: '5' })).pageSize).toBe(10);
    expect(actionCalls.at(-1)?.pageSize).toBe(10);
  });

  it('throws when the entries cannot be read, so the page shows its error state', async () => {
    actionFails = true;
    await expect(loadActivityLogPage('store-1', {})).rejects.toThrow();
  });

  it('renders the clamped page with the footer on page 2, not the empty state', async () => {
    const { entries, total, page, pageSize } = await loadActivityLogPage('store-1', { page: '99' });
    const { container } = renderContainer({ entries, total, page, pageSize });

    expect(screen.queryByText(t.emptyTitle)).toBeNull();
    expect(screen.getAllByRole('button', { name: g.actions.expand })).toHaveLength(2);
    expect(container.textContent).toContain('11');
    expect(container.textContent).toContain('de 12');
  });

  it('shows 10 in the footer selector when the URL asked for 5 per page', async () => {
    const { entries, total, page, pageSize } = await loadActivityLogPage('store-1', { pageSize: '5' });
    renderContainer({ entries, total, page, pageSize });

    expect(screen.getByRole('combobox').textContent).toBe('10');
  });

  it('writes the page size to the URL and goes back to page 1', async () => {
    const updates: string[] = [];
    renderContainer({ total: 60, page: 3, nuqs: { searchParams: { page: '3' }, onUrlUpdate: (event) => updates.push(event.queryString) } });

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    fireEvent.click(await screen.findByRole('option', { name: '25' }));

    await waitFor(() => {
      const query = new URLSearchParams(updates.at(-1));
      expect(query.get('pageSize')).toBe('25');
      expect(query.get('page') ?? '1').toBe('1');
    });
  });
});

describe('the list and its skeleton', () => {
  it('draws no footer when there is no entry, only the empty state', () => {
    renderContainer({ entries: [], total: 0 });

    expect(screen.getByText(t.emptyTitle)).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('ends the loading state with the footer in its loading shape', () => {
    const { container } = render(<ActivityLogSkeleton toolbar={false} />);

    expect(container.textContent).toContain(messages.pagination.rowsPerPage);
  });

  it('draws the toolbar slots of the page (search, Filters and the export button) in the full skeleton', () => {
    const { container } = render(<ActivityLogSkeleton />);

    // search + Filters + one trailing action (no primary action on this route)
    expect(container.querySelectorAll('[aria-hidden="true"] > [data-slot="skeleton"]').length).toBe(3);
  });
});
