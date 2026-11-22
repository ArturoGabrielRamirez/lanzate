/**
 * Shift history tab (cash registers stage 13, spec §6.3)
 *
 * `CashShiftsHistory` reads `listCashShiftsAction` (mocked here):
 * - each closed shift with register, branch, cashier, its three numbers,
 *   "Conteo corregido" when corrected, "Cerrado sin conteo" for an automatic
 *   close (and "Sin conteo" instead of the differences), and a link to its detail;
 * - changing a date filter reads again from page 1 with that day; "Limpiar
 *   filtros" goes back to no filters;
 * - empty states with and without filters;
 * - a failed read (also a rejected one, without network) shows the error
 *   with "Reintentar", which reads again.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { CashShiftHistoryPage, CashShiftHistoryRow } from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import type { ServerResponse } from '@/features/global/types/action-wrapper.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import messages from '@/messages/es.json';

type ListImpl = (input: Record<string, unknown>) => Promise<ServerResponse<CashShiftHistoryPage>>;

function row(overrides: Partial<CashShiftHistoryRow> = {}): CashShiftHistoryRow {
  return {
    id: 'shift-1',
    registerName: 'Caja 1',
    branchName: 'Centro',
    cashierName: 'Ana',
    openedAt: new Date('2026-11-13T12:00:00Z'),
    closedAt: new Date('2026-11-13T21:00:00Z'),
    closeKind: 'COUNTED',
    closingExpectedCash: 15000,
    hasCorrection: false,
    difference: computeExplainedDifference({ closingExpectedCash: 15000, closingCountedCash: 14000, correctedCountedCash: null, adjustments: [] }),
    ...overrides,
  };
}

const PAGE: CashShiftHistoryPage = {
  total: 2,
  rows: [
    row({
      id: 'shift-1',
      hasCorrection: true,
      difference: computeExplainedDifference({
        closingExpectedCash: 15000,
        closingCountedCash: 14000,
        correctedCountedCash: 14500,
        adjustments: [{ method: 'CASH', amount: -500 }],
      }),
    }),
    row({
      id: 'shift-2',
      registerName: 'Caja 2',
      cashierName: null,
      closeKind: 'AUTO_STORE_CLOSED',
      difference: computeExplainedDifference({ closingExpectedCash: 8000, closingCountedCash: null, correctedCountedCash: null, adjustments: [] }),
    }),
  ],
};

let listImpl: ListImpl = async () => ({ hasError: false, message: '', payload: PAGE });
const listCashShiftsAction = mock((input: Record<string, unknown>) => listImpl(input));
mock.module('@/features/cash-registers/actions/list-cash-shifts.action', () => ({ listCashShiftsAction }));

const t = messages.store.cashRegisters.history;
/** formatCurrency with its non-breaking space collapsed, as Testing Library's text matcher reads it. */
const money = (amount: number) => formatCurrency(amount).replace(/\s+/g, ' ');

async function renderHistory() {
  const { CashShiftsHistory } = await import('@/features/cash-registers/components/admin/cash-shifts-history');
  return render(
    <CashShiftsHistory
      storeId="store-1"
      subdomain="lo-de-mauri"
      branches={[{ id: 'branch-1', name: 'Centro', isMain: true }]}
      registers={[]}
      cashiers={[{ userId: 'user-1', name: 'Ana' }]}
    />,
  );
}

beforeEach(() => {
  listCashShiftsAction.mockClear();
  listImpl = async () => ({ hasError: false, message: '', payload: PAGE });
});

afterEach(cleanup);

describe('CashShiftsHistory: rows', () => {
  it('reads the store\'s first page without filters', async () => {
    await renderHistory();
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalled());
    expect(listCashShiftsAction.mock.calls[0][0]).toEqual({
      storeId: 'store-1',
      search: '',
      branchId: '',
      registerId: '',
      cashierUserId: '',
      from: '',
      to: '',
      page: 1,
      pageSize: 20,
    });
  });

  it('each shift with its three numbers, the badges and a link to its detail', async () => {
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText('Caja 1 · Centro')).toBeTruthy());

    // Corrected: −1.000 at the close, −500 adjustments, 14.500 − (15.000 − 500) = 0 explained
    expect(view.getByText(money(-1000))).toBeTruthy();
    expect(view.getByText(money(-500))).toBeTruthy();
    expect(view.getAllByText(new RegExp(t.corrected)).length).toBe(1);
    // Automatic close: "Cerrado sin conteo" and "Sin conteo" instead of the differences
    expect(view.getByText('Caja 2 · Centro')).toBeTruthy();
    expect(view.getByText(t.autoClosed)).toBeTruthy();
    expect(view.getAllByText(t.notCounted).length).toBeGreaterThanOrEqual(2);
    expect(view.getByText(new RegExp(`^${t.unknownCashier} · abrió`))).toBeTruthy();

    const links = view.getAllByRole('link') as HTMLAnchorElement[];
    expect(links.some((link) => link.getAttribute('href')?.endsWith('/stores/lo-de-mauri/operations/cash-shifts/shift-1'))).toBe(true);
    expect(links.some((link) => link.getAttribute('href')?.endsWith('/stores/lo-de-mauri/operations/cash-shifts/shift-2'))).toBe(true);
  });

  // Stage 19 (review 2, finding 2): a closed "choque sin conexión" is in the history with its own badge
  it('a closed conflict shift carries the "Choque" badge; the others do not', async () => {
    listImpl = async () => ({
      hasError: false,
      message: '',
      payload: { total: 2, rows: [row({ id: 'conflict', registerName: 'Caja 3', isConflict: true }), row({ id: 'normal', registerName: 'Caja 4' })] },
    });
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText('Caja 3 · Centro')).toBeTruthy());

    expect(view.getAllByText(t.conflict)).toHaveLength(1);
    const badgeRow = view.getByText(t.conflict).closest('[class*="grid"]') ?? view.getByText(t.conflict).parentElement?.parentElement;
    expect(badgeRow?.textContent).toContain('Caja 3');
    expect(badgeRow?.textContent).not.toContain('Caja 4');
  });
});

describe('CashShiftsHistory: filters and empty states', () => {
  it('a "Desde" day from the Filters dialog reads again from page 1 with that day, and the marker clears it', async () => {
    const view = await renderHistory();
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(1));

    fireEvent.click(view.getByRole('button', { name: messages.global.filtersDialog.buttonAria }));
    fireEvent.change(view.getByLabelText(t.filters.from), { target: { value: '2026-11-10' } });
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(2));
    expect(listCashShiftsAction.mock.calls[1][0]).toMatchObject({ from: '2026-11-10', page: 1 });
    fireEvent.click(view.getByRole('button', { name: messages.global.filtersDialog.apply }));

    fireEvent.click(await waitFor(() => view.getByRole('button', { name: messages.global.activeFilters.clearAria })));
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(3));
    expect(listCashShiftsAction.mock.calls[2][0]).toMatchObject({ from: '', to: '' });
  });

  it('the search box reads again from page 1 with the text, once typing pauses, and the marker clears it', async () => {
    const view = await renderHistory();
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(1));

    fireEvent.change(view.getByLabelText(t.search.label), { target: { value: 'Centro' } });
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(2), { timeout: 2000 });
    expect(listCashShiftsAction.mock.calls[1][0]).toMatchObject({ search: 'Centro', page: 1 });

    fireEvent.click(await waitFor(() => view.getByRole('button', { name: messages.global.activeFilters.clearAria })));
    await waitFor(() => expect(listCashShiftsAction).toHaveBeenCalledTimes(3));
    expect(listCashShiftsAction.mock.calls[2][0]).toMatchObject({ search: '' });
  });

  it('no closed shifts yet: "Todavía no hay turnos cerrados."', async () => {
    listImpl = async () => ({ hasError: false, message: '', payload: { rows: [], total: 0 } });
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText(t.empty)).toBeTruthy());
  });

  it('nothing with the filters: its own empty text', async () => {
    listImpl = async () => ({ hasError: false, message: '', payload: { rows: [], total: 0 } });
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText(t.empty)).toBeTruthy());
    fireEvent.click(view.getByRole('button', { name: messages.global.filtersDialog.buttonAria }));
    fireEvent.change(view.getByLabelText(t.filters.to), { target: { value: '2026-11-01' } });
    await waitFor(() => expect(view.getByText(t.emptyFiltered)).toBeTruthy());
  });
});

describe('CashShiftsHistory: a failed read', () => {
  it('a server error shows the error with "Reintentar", which reads again', async () => {
    listImpl = async () => ({ hasError: true, message: 'errors.cashRegisters.forbidden', payload: null });
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText(t.loadError)).toBeTruthy());

    listImpl = async () => ({ hasError: false, message: '', payload: PAGE });
    fireEvent.click(view.getByRole('button', { name: messages.global.errorState.retry }));
    await waitFor(() => expect(view.getByText('Caja 1 · Centro')).toBeTruthy());
    expect(listCashShiftsAction).toHaveBeenCalledTimes(2);
  });

  it('a rejected read (no connection) shows the error instead of breaking the screen', async () => {
    listImpl = async () => {
      throw new Error('network');
    };
    const view = await renderHistory();
    await waitFor(() => expect(view.getByText(t.loadError)).toBeTruthy());
  });
});
