/**
 * Export of the activity log as CSV (`exportActivityLogCsvAction`)
 *
 * Without a database: auth, the store access context and the data layer are mocked; the store
 * access guard is the real one. Covers the access rule (owner or `can_view_reports`; a stranger
 * or another store gets `{ error }` and nothing is read), header + one line per entry with
 * `dd/MM/yyyy HH:mm` dates, the filters the list has on screen, paging through the data layer,
 * the row cap, the formula guard on user text, and the anonymized user label.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type { ActivityLogEntry } from '@/features/activity-log/types';
import { EXPORT_MAX_ROWS, EXPORT_PAGE_SIZE } from '@/features/global/constants/export.constants';
import messages from '@/messages/es.json';

const STORE_ID = 'store-1';

let isOwner = false;
let permissions: Record<string, boolean> = {};
let hasAccess = true;

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
mock.module('next-intl/server', () => ({
  getTranslations: async () => {
    const lookup = (key: string) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);
    const t = (key: string, values?: Record<string, unknown>) => {
      const text = lookup(key);
      return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name) => String(values?.[name])) : key;
    };
    t.has = (key: string) => typeof lookup(key) === 'string';
    return t;
  },
}));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'viewer-1', email: 'viewer@test.com' } }),
}));
function accessContext(storeId: string) {
  // The viewer belongs to STORE_ID only
  if (!hasAccess || storeId !== STORE_ID) return null;
  const store = { id: storeId, isEnabled: true, deletedAt: null };
  if (isOwner) return { store, isOwner: true, permissions: null };
  return { store, isOwner: false, permissions: { can_view_reports: false, ...permissions } };
}
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData: async (storeId: string) => accessContext(storeId),
  getStoreAccessContextData: async () => accessContext(STORE_ID),
}));
mock.module('@/lib/prisma', () => ({ prisma: {} }));

function entry(index: number, overrides: Partial<ActivityLogEntry> = {}): ActivityLogEntry {
  return {
    id: `log-${index}`,
    userId: 'user-1',
    storeId: STORE_ID,
    action: 'ORDER_CREATED',
    entityType: 'ORDER',
    entityId: `order-${index}`,
    details: `Details ${index}`,
    metadata: null,
    ipAddress: null,
    userAgent: null,
    createdAt: new Date('2026-11-13T21:00:00Z'),
    user: { email: 'ana@test.com', username: 'ana', isAnonymized: false },
    entityName: '#0023',
    ...overrides,
  };
}

let allEntries: ActivityLogEntry[] = [];
let reportedTotal: number | null = null;
const getActivityLogsData = mock(async (input: { page: number; pageSize: number }) => ({
  entries: allEntries.slice((input.page - 1) * input.pageSize, input.page * input.pageSize),
  total: reportedTotal ?? allEntries.length,
}));
mock.module('@/features/activity-log/data/get-activity-logs.data', () => ({ getActivityLogsData }));

const { exportActivityLogCsvAction } = await import('@/features/activity-log/actions/export-activity-log-csv.action');

const lines = (csv: string) => csv.replace(/^﻿/, '').trim().split('\r\n');

beforeEach(() => {
  isOwner = false;
  hasAccess = true;
  permissions = { can_view_reports: true };
  allEntries = [entry(1), entry(2)];
  reportedTotal = null;
  getActivityLogsData.mockClear();
});

describe('exportActivityLogCsvAction: who can export', () => {
  it('rejects an employee without can_view_reports, and reads nothing', async () => {
    permissions = { can_view_reports: false };
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    expect('error' in result).toBe(true);
    expect(getActivityLogsData).not.toHaveBeenCalled();
  });

  it('rejects someone without access to the store, and reads nothing', async () => {
    hasAccess = false;
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    expect('error' in result).toBe(true);
    expect(getActivityLogsData).not.toHaveBeenCalled();
  });

  it('rejects a user of another store (the store id is not one they belong to), and reads nothing', async () => {
    isOwner = true;
    const result = await exportActivityLogCsvAction('another-store', {});
    expect('error' in result).toBe(true);
    expect(getActivityLogsData).not.toHaveBeenCalled();
  });

  it('lets the owner export, with no permission object', async () => {
    isOwner = true;
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    expect('csv' in result).toBe(true);
  });

  it('lets an employee with can_view_reports export', async () => {
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    expect('csv' in result).toBe(true);
  });
});

describe('exportActivityLogCsvAction: the file', () => {
  it('gives the header plus one line per entry, with a dated file name and dd/MM/yyyy HH:mm dates', async () => {
    const result = await exportActivityLogCsvAction(STORE_ID, { search: 'Details', entityType: 'ORDER', dateFrom: '2026-11-01', dateTo: '2026-11-30' });
    if ('error' in result) throw new Error(result.error);

    expect(result.filename).toMatch(/^historial-\d{4}-\d{2}-\d{2}\.csv$/);
    const rows = lines(result.csv);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain(messages.activityLog.export.columns.date);
    expect(rows[0]).toContain(messages.activityLog.export.columns.user);
    expect(rows[0]).toContain(messages.activityLog.export.columns.details);
    expect(rows[1]).toContain('log-1');
    expect(rows[1]).toContain('13/11/2026 18:00');
    expect(rows[1]).toContain('ana');
    expect(rows[1]).toContain(messages.activityLog.actions.ORDER_CREATED);
    expect(rows[1]).toContain(messages.activityLog.entityTypes.ORDER);
    expect(rows[1]).toContain('#0023');
    expect(rows[1]).toContain('Details 1');
  });

  it('reads with the filters of the list, from page 1, in pages of 100', async () => {
    await exportActivityLogCsvAction(STORE_ID, { search: 'Details', entityType: 'ORDER', dateFrom: '2026-11-01', dateTo: '2026-11-30' });
    expect(getActivityLogsData.mock.calls[0][0]).toMatchObject({
      storeId: STORE_ID,
      search: 'Details',
      entityType: 'ORDER',
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      page: 1,
      pageSize: EXPORT_PAGE_SIZE,
    });
  });

  it('writes the translated detail of an entry that has one (a known legacy sentence)', async () => {
    allEntries = [entry(1, { details: 'Order created via POS' })];
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);
    expect(lines(result.csv)[1]).toContain(messages.activityLog.details.orderCreatedViaPos);
  });

  it('keeps the anonymized label of a deleted user, never the scrubbed username', async () => {
    allEntries = [entry(1, { user: { email: 'deleted@x.com', username: 'deleted_cabc123', isAnonymized: true } })];
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);
    expect(lines(result.csv)[1]).toContain(messages.activityLog.deletedUser);
    expect(result.csv).not.toContain('deleted_cabc123');
  });

  it('neutralizes user text that looks like a formula, and keeps a plain number as a number', async () => {
    allEntries = [
      entry(1, { user: { email: 'a@b.com', username: '=HYPERLINK("http://x")', isAnonymized: false }, details: '@SUM(1+1)', entityName: '-5.00' }),
    ];
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);

    expect(result.csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(result.csv).toContain("'@SUM(1+1)");
    expect(lines(result.csv)[1].split(',')).toContain('-5.00');
    expect(result.csv).not.toContain("'-5.00");
  });
});

describe('exportActivityLogCsvAction: paging and the cap', () => {
  it('pages through the data layer until every entry is read', async () => {
    allEntries = Array.from({ length: EXPORT_PAGE_SIZE + 20 }, (_, index) => entry(index + 1));
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);

    expect(getActivityLogsData).toHaveBeenCalledTimes(2);
    expect(getActivityLogsData.mock.calls[1][0]).toMatchObject({ page: 2 });
    expect(lines(result.csv)).toHaveLength(EXPORT_PAGE_SIZE + 20 + 1);
  });

  it('answers an error, not a partial file, past the row cap', async () => {
    allEntries = [entry(1)];
    reportedTotal = EXPORT_MAX_ROWS + 1;
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if (!('error' in result)) throw new Error('expected an error');
    expect(result.error).toContain(String(EXPORT_MAX_ROWS));
  });

  it('stops on an empty page even when the reported total is not reached', async () => {
    allEntries = [entry(1), entry(2)];
    reportedTotal = 3000;
    const result = await exportActivityLogCsvAction(STORE_ID, {});
    if ('error' in result) throw new Error(result.error);

    expect(getActivityLogsData).toHaveBeenCalledTimes(2);
    expect(lines(result.csv)).toHaveLength(3);
  });
});
