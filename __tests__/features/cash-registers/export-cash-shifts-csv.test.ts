/**
 * Export of the shift history as CSV (`exportCashShiftsCsvAction`)
 *
 * Without a database: auth, the store access context and the list service are mocked; the
 * store access guard is the real one. Covers the supervisor-only rule, header + one line per
 * shift, paging through the service, numeric money (`-5.00`), and the row cap.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { CashShiftHistoryRow } from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import { EXPORT_MAX_ROWS, EXPORT_PAGE_SIZE } from '@/features/global/constants/export.constants';
import messages from '@/messages/es.json';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];

let isOwner = false;
let permissions: Record<string, boolean> = {};
let hasAccess = true;

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
mock.module('next-intl/server', () => ({
  getTranslations: async () => (key: string, values?: Record<string, unknown>) => {
    const text = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);
    return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name) => String(values?.[name])) : key;
  },
}));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'viewer-1', email: 'viewer@test.com' } }),
}));
function accessContext(storeId: string) {
  if (!hasAccess) return null;
  const store = { id: storeId, isEnabled: true, deletedAt: null };
  if (isOwner) return { store, isOwner: true, permissions: null };
  return { store, isOwner: false, permissions: { can_supervise_cash_registers: false, ...permissions } };
}
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData: async (storeId: string) => accessContext(storeId),
  getStoreAccessContextData: async () => accessContext(STORE_ID),
}));
mock.module('@/lib/prisma', () => ({ prisma: {} }));

function shift(index: number, overrides: Partial<CashShiftHistoryRow> = {}): CashShiftHistoryRow {
  return {
    id: `shift-${index}`,
    registerName: 'Caja 1',
    branchName: 'Centro',
    cashierName: 'Ana',
    openedAt: new Date('2026-11-13T12:00:00Z'),
    closedAt: new Date('2026-11-13T21:00:00Z'),
    closeKind: 'COUNTED',
    closingExpectedCash: 1000,
    hasCorrection: false,
    difference: computeExplainedDifference({ closingExpectedCash: 1000, closingCountedCash: 995, correctedCountedCash: null, adjustments: [] }),
    ...overrides,
  };
}

let allRows: CashShiftHistoryRow[] = [];
let reportedTotal: number | null = null;
const listCashShiftsService = mock(async (input: { page: number; pageSize: number }) => ({
  rows: allRows.slice((input.page - 1) * input.pageSize, input.page * input.pageSize),
  total: reportedTotal ?? allRows.length,
}));
mock.module('@/features/cash-registers/services/list-cash-shifts.service', () => ({ listCashShiftsService }));

const { exportCashShiftsCsvAction } = await import('@/features/cash-registers/actions/export-cash-shifts-csv.action');

const lines = (csv: string) => csv.replace(/^﻿/, '').trim().split('\r\n');

beforeEach(() => {
  isOwner = false;
  hasAccess = true;
  permissions = { can_supervise_cash_registers: true };
  allRows = [shift(1), shift(2)];
  reportedTotal = null;
  listCashShiftsService.mockClear();
});

describe('exportCashShiftsCsvAction', () => {
  it('rejects someone who does not supervise, and reads nothing', async () => {
    permissions = { can_operate_cash_register: true };
    const result = await exportCashShiftsCsvAction(STORE_ID, {});
    expect('error' in result).toBe(true);
    expect(listCashShiftsService).not.toHaveBeenCalled();
  });

  it('rejects someone without access to the store (no access context), and reads nothing', async () => {
    hasAccess = false;
    const result = await exportCashShiftsCsvAction(STORE_ID, {});
    expect('error' in result).toBe(true);
    expect(listCashShiftsService).not.toHaveBeenCalled();
  });

  it('gives a supervisor the header plus one line per shift, with a dated file name', async () => {
    const result = await exportCashShiftsCsvAction(STORE_ID, { search: 'Centro' });
    if ('error' in result) throw new Error(result.error);

    expect(result.filename).toMatch(/^turnos-de-caja-\d{4}-\d{2}-\d{2}\.csv$/);
    const rows = lines(result.csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain(messages.store.cashRegisters.history.export.columns.explainedDifference);
    expect(rows[1]).toContain('shift-1');
    expect(rows[1]).toContain('13/11/2026 18:00');
    expect(listCashShiftsService.mock.calls[0][0]).toMatchObject({ storeId: STORE_ID, search: 'Centro', page: 1, pageSize: EXPORT_PAGE_SIZE });
  });

  it('keeps a negative difference as a plain number, without apostrophe', async () => {
    const result = await exportCashShiftsCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);
    expect(lines(result.csv)[1].split(',')).toContain('-5.00');
    expect(result.csv).not.toContain("'-5.00");
  });

  it('pages through the service until every shift is read', async () => {
    allRows = Array.from({ length: EXPORT_PAGE_SIZE + 20 }, (_, index) => shift(index + 1));
    const result = await exportCashShiftsCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);

    expect(listCashShiftsService).toHaveBeenCalledTimes(2);
    expect(listCashShiftsService.mock.calls[1][0]).toMatchObject({ page: 2 });
    expect(lines(result.csv)).toHaveLength(EXPORT_PAGE_SIZE + 20 + 1);
  });

  it('answers an error, not a partial file, past the row cap', async () => {
    allRows = [shift(1)];
    reportedTotal = EXPORT_MAX_ROWS + 1;
    const result = await exportCashShiftsCsvAction(STORE_ID, {});
    expect('error' in result).toBe(true);
  });
});
