/**
 * countPendingOfflineLogoutItems Tests
 *
 * The two queue readers are fakes. The point is the three-way answer: a number (known, maybe partial), `0` (nothing
 * waits or there is no IndexedDB) and `null` (unknown: failed or did not answer). `null` must never become `0`,
 * because the caller deletes the queue only on a known zero.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

const listPendingOrders = mock(async (): Promise<unknown[]> => []);
const listPendingCashShiftOperations = mock(async (): Promise<unknown[]> => []);

mock.module('@/features/sales/data/pending-orders-queue.data', () => ({ listPendingOrders }));
mock.module('@/features/sales/data/pending-cash-shift-operations.data', () => ({ listPendingCashShiftOperations }));
mock.module('@/features/offline/constants/offline.constants', () => ({ QUEUE_COUNT_TIMEOUT_MS: 30 }));

const { countPendingOfflineLogoutItems } = await import('@/features/offline/utils/count-pending-offline-logout-items');

const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
const fail = () => Promise.reject(new Error('idb broken'));

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: {} });
  listPendingOrders.mockReset();
  listPendingCashShiftOperations.mockReset();
  listPendingOrders.mockImplementation(async () => []);
  listPendingCashShiftOperations.mockImplementation(async () => []);
});

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'indexedDB', original);
  else delete (globalThis as { indexedDB?: unknown }).indexedDB;
});

describe('countPendingOfflineLogoutItems', () => {
  it('adds sales and cash-shift operations', async () => {
    listPendingOrders.mockImplementation(async () => [1, 2]);
    listPendingCashShiftOperations.mockImplementation(async () => [3]);

    expect(await countPendingOfflineLogoutItems()).toBe(3);
  });

  it('is a known zero when both lists are empty', async () => {
    expect(await countPendingOfflineLogoutItems()).toBe(0);
  });

  it('is 0 without IndexedDB (no queue can exist there)', async () => {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;

    expect(await countPendingOfflineLogoutItems()).toBe(0);
    expect(listPendingOrders).not.toHaveBeenCalled();
  });

  it('is unknown (null) when both reads fail', async () => {
    listPendingOrders.mockImplementation(fail);
    listPendingCashShiftOperations.mockImplementation(fail);

    expect(await countPendingOfflineLogoutItems()).toBeNull();
  });

  it('is unknown (null) when one read fails and the other is empty', async () => {
    listPendingOrders.mockImplementation(fail);

    expect(await countPendingOfflineLogoutItems()).toBeNull();
  });

  it('keeps the partial count when one read fails but the other has items', async () => {
    listPendingOrders.mockImplementation(fail);
    listPendingCashShiftOperations.mockImplementation(async () => [1, 2]);

    expect(await countPendingOfflineLogoutItems()).toBe(2);
  });

  it('is unknown (null) when IndexedDB never answers', async () => {
    listPendingOrders.mockImplementation(() => new Promise<unknown[]>(() => {}));

    expect(await countPendingOfflineLogoutItems()).toBeNull();
  });
});
