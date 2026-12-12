/**
 * useOfflineReadiness (offline stage 7): reads the saved session and the last preload result for the panel.
 *
 * Only while `enabled` (the panel is open); again after each "Actualizar" (`OFFLINE_REFRESH_DONE_EVENT`); the preload
 * result is read for the session's owner; a failing read changes nothing. The storage reads are fakes.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { OFFLINE_REFRESH_DONE_EVENT } from '@/features/offline/constants/offline.constants';
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types';
import type { OfflinePreloadStatus, OfflineSessionRecord } from '@/features/offline/types/offline-storage.types';

let session: OfflineSessionRecord | null = null;
let preload: OfflinePreloadStatus | null = null;
const readSessionRecord = mock(async () => session);
const readSnapshot = mock(async (_key: string, _ownerId: string) => (preload ? { value: preload } : null));

mock.module('@/features/offline/data/offline-snapshots.data', () => ({ readSessionRecord, readSnapshot }));

const { useOfflineReadiness } = await import('@/features/offline/hooks/use-offline-readiness');

function makeSession(): OfflineSessionRecord {
  return {
    key: 'session',
    ownerId: 'u1',
    email: 'a@b.c',
    locale: 'es',
    stores: [{ id: 's1', subdomain: 'uno', name: 'Uno', role: 'OWNER', canSell: true }],
    validatedAt: '2026-12-08T10:00:00.000Z',
  };
}

function makePreload(reason?: string): OfflinePreloadStatus {
  return { ownerId: 'u1', locale: 'es', storeIds: ['s1'], finishedAt: '2026-12-08T10:00:00.000Z', stores: { s1: { status: 'ok', ...(reason ? { reason } : {}) } } };
}

beforeEach(() => {
  session = makeSession();
  preload = makePreload();
  readSessionRecord.mockClear();
  readSnapshot.mockClear();
});

afterEach(() => {
  cleanup();
});

describe('useOfflineReadiness', () => {
  it('disabled (the panel is closed): reads nothing; the initial value depends on the connection', () => {
    const online = renderHook(() => useOfflineReadiness(false, true));
    const offline = renderHook(() => useOfflineReadiness(false, false));

    expect(readSessionRecord).not.toHaveBeenCalled();
    expect(online.result.current.state).toBe('preparing');
    expect(offline.result.current.state).toBe('notReady');
  });

  it('enabled: reads the session and the preload result of ITS owner, and answers ready with the stores', async () => {
    const { result } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(result.current.state).toBe('ready'));

    expect(readSnapshot.mock.calls[0]).toEqual([OFFLINE_KEYS.preloadStatus, 'u1']);
    expect(result.current.savedAt).toBe('2026-12-08T10:00:00.000Z');
    expect(result.current.stores.map((store) => store.subdomain)).toEqual(['uno']);
  });

  it('a preload that saved only part of a store: notReady, naming it', async () => {
    preload = makePreload('saveData');
    const { result } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(result.current.state).toBe('notReady'));

    expect(result.current.missingStoreNames).toEqual(['Uno']);
  });

  it('no saved session: no preload read, preparing online', async () => {
    session = null;
    const { result } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(readSessionRecord).toHaveBeenCalled());

    expect(readSnapshot).not.toHaveBeenCalled();
    expect(result.current.state).toBe('preparing');
    expect(result.current.stores).toEqual([]);
  });

  it('reads again when the "Actualizar" preload finishes', async () => {
    preload = makePreload('error');
    const { result } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(result.current.state).toBe('notReady'));

    preload = makePreload();
    act(() => { window.dispatchEvent(new Event(OFFLINE_REFRESH_DONE_EVENT)); });

    await waitFor(() => expect(result.current.state).toBe('ready'));
  });

  it('a failing read leaves the value as it was and does not throw', async () => {
    readSessionRecord.mockImplementationOnce(async () => {
      throw new Error('idb failed');
    });
    const { result } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(readSessionRecord).toHaveBeenCalled());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });

    expect(result.current.state).toBe('preparing');
  });

  it('after unmount the done event is ignored (the listener is removed)', async () => {
    const { unmount } = renderHook(() => useOfflineReadiness(true, true));

    await waitFor(() => expect(readSessionRecord).toHaveBeenCalledTimes(1));
    unmount();
    window.dispatchEvent(new Event(OFFLINE_REFRESH_DONE_EVENT));

    expect(readSessionRecord).toHaveBeenCalledTimes(1);
  });
});
