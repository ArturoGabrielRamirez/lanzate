/**
 * useOfflineStatus (offline stage 7): connection + queue + needsLogin + what went up lately.
 *
 * The green "Se subieron N" state ends by itself: the hook re-evaluates when the window of the newest upload closes,
 * so the indicator goes back to resting without any other event.
 */

import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';


import { ConnectivityHarness } from '@/__tests__/helpers/connectivity-harness';
import { createQueueValue, queuedSale, syncedItem } from '@/__tests__/helpers/offline-queue-fixtures';
import type { QueueScenario } from '@/__tests__/helpers/offline-queue-fixtures';
import { SYNCED_INDICATOR_MS } from '@/features/offline/constants/offline.constants';
import { useOfflineStatus } from '@/features/offline/hooks/use-offline-status';
import { OfflineQueueContext } from '@/features/offline/providers/offline-queue-context';

import type { ReactNode } from 'react';

function wrapperFor(scenario: QueueScenario) {
  const { value } = createQueueValue(scenario);

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ConnectivityHarness initial={scenario.connectivity ?? 'online'}>
        <OfflineQueueContext.Provider value={value}>{children}</OfflineQueueContext.Provider>
      </ConnectivityHarness>
    );
  };
}

afterEach(() => {
  cleanup();
});

describe('useOfflineStatus', () => {
  it('puts the connection next to the derived state', () => {
    const { result } = renderHook(() => useOfflineStatus(), { wrapper: wrapperFor({ connectivity: 'unreachable', orders: [queuedSale('a')] }) });

    expect(result.current.connectivity).toBe('unreachable');
    expect(result.current.state).toBe('pending');
    expect(result.current.pendingCount).toBe(1);
    expect(result.current.isDisconnected).toBe(true);
  });

  it('a fresh upload is "synced" and, when its window closes, the state goes back to idle by itself', async () => {
    // Uploaded SYNCED_INDICATOR_MS - 150 ms ago: the window closes in about 150 ms
    const syncedAt = new Date(Date.now() - (SYNCED_INDICATOR_MS - 150)).toISOString();
    const { result } = renderHook(() => useOfflineStatus(), {
      wrapper: wrapperFor({ recentSynced: [syncedItem('a', { syncedAt })], lastSyncedAt: syncedAt }),
    });

    expect(result.current.state).toBe('synced');

    await waitFor(() => expect(result.current.state).toBe('idle'), { timeout: 1500 });
    expect(result.current.syncedCount).toBe(0);
  });

  it('an upload already outside the window is idle from the start', () => {
    const syncedAt = new Date(Date.now() - SYNCED_INDICATOR_MS - 1000).toISOString();
    const { result } = renderHook(() => useOfflineStatus(), {
      wrapper: wrapperFor({ recentSynced: [syncedItem('a', { syncedAt })], lastSyncedAt: syncedAt }),
    });

    expect(result.current.state).toBe('idle');
  });
});
