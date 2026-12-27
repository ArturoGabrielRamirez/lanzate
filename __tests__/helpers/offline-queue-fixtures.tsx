/**
 * Fixtures for the components that read the global queue and the connection (offline stage 7): queued sales and shift
 * operations, uploaded items, and a wrapper that mounts the real contexts with values the test controls.
 */

import { mock } from 'bun:test';

import { ConnectivityHarness } from '@/__tests__/helpers/connectivity-harness';
import { DEFAULT_OFFLINE_QUEUE_CONTEXT, OfflineQueueContext } from '@/features/offline/providers/offline-queue-context';
import type { ConnectivityStatus } from '@/features/offline/types/connectivity.types';
import type { OfflineQueueContextValue } from '@/features/offline/types/offline-queue-context.types';
import type { OfflineRecentSyncedItem } from '@/features/offline/types/offline-storage.types';
import type { OfflineQueueState, PendingCashShiftOperation, PendingOrder, SyncStatus } from '@/features/sales/types/offline-queue.types';

import type { ReactNode } from 'react';

export function queuedSale(
  id: string,
  { status = 'pending', storeId = 's1', error = null, total = 1000 }: { status?: SyncStatus; storeId?: string; error?: string | null; total?: number } = {}
): PendingOrder {
  return {
    id,
    userId: 'u1',
    storeId,
    orderData: {
      storeId,
      branchId: 'b1',
      items: [{ productId: 'p1', variantId: 'v1', quantity: 2 }],
      payments: [{ method: 'CASH', amount: total }],
      expectedTotal: total,
      clientReferenceId: id,
    },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status, error, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingOrder;
}

export function queuedOperation(id: string, status: SyncStatus = 'pending'): PendingCashShiftOperation {
  return {
    kind: 'cash-shift-operation',
    id,
    userId: 'u1',
    storeId: 's1',
    operation: { kind: 'open', clientReferenceId: id, occurredAt: '2026-12-08T11:00:00.000Z', openingCash: 0 },
    metadata: { timestamp: '2026-12-08T11:00:00.000Z', retryCount: 0, status, error: null, lastAttemptAt: null, nextRetryAt: null },
  } as unknown as PendingCashShiftOperation;
}

export function syncedItem(id: string, overrides: Partial<OfflineRecentSyncedItem> = {}): OfflineRecentSyncedItem {
  return {
    id,
    kind: 'sale',
    storeId: 's1',
    total: 2500,
    saleNumber: 17,
    orderId: `order-${id}`,
    operationKind: null,
    syncedAt: new Date().toISOString(),
    ...overrides,
  };
}

export type QueueScenario = {
  connectivity?: ConnectivityStatus;
  orders?: PendingOrder[];
  cashShiftOperations?: PendingCashShiftOperation[];
  waitingOtherOwner?: number;
  needsLogin?: boolean;
  recentSynced?: OfflineRecentSyncedItem[];
  lastSyncedAt?: string | null;
  retryNow?: (id: string) => Promise<void>;
  removeLocal?: (id: string) => Promise<void>;
};

/** The context value of a scenario, and the spies the test may assert on. */
export function createQueueValue(scenario: QueueScenario = {}) {
  const retryNow = mock(scenario.retryNow ?? (async (_id: string) => undefined));
  const removeLocal = mock(scenario.removeLocal ?? (async (_id: string) => undefined));
  const queue: OfflineQueueState = {
    ...DEFAULT_OFFLINE_QUEUE_CONTEXT.queue,
    orders: scenario.orders ?? [],
    cashShiftOperations: scenario.cashShiftOperations ?? [],
    waitingOtherOwner: scenario.waitingOtherOwner ?? 0,
    retryNow,
    removeLocal,
  };
  const value: OfflineQueueContextValue = {
    ...DEFAULT_OFFLINE_QUEUE_CONTEXT,
    queue,
    needsLogin: scenario.needsLogin ?? false,
    recentSynced: scenario.recentSynced ?? [],
    lastSyncedAt: scenario.lastSyncedAt ?? scenario.recentSynced?.[0]?.syncedAt ?? null,
  };

  return { value, retryNow, removeLocal };
}

/** Wraps a component in the connectivity and queue contexts of a scenario. */
export function QueueScenarioProvider({ scenario, children }: { scenario?: QueueScenario; children: ReactNode }) {
  const { value } = createQueueValue(scenario);

  return (
    <ConnectivityHarness initial={scenario?.connectivity ?? 'online'}>
      <OfflineQueueContext.Provider value={value}>{children}</OfflineQueueContext.Provider>
    </ConnectivityHarness>
  );
}
