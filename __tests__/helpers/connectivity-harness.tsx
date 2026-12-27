/**
 * Test harness for components that read `useConnectivity()`: mounts them inside a real `ConnectivityContext.Provider`
 * whose status the test controls, so a "connection came back" is a status change (offline/unreachable -> online) and
 * not a bare `online` window event (the provider does the ping; here the test says what it answered).
 */

import { act } from '@testing-library/react';
import { useEffect, useState } from 'react';

import { ConnectivityContext } from '@/features/offline/providers/connectivity-provider';
import type { ConnectivityState, ConnectivityStatus } from '@/features/offline/types/connectivity.types';

import type { ReactNode } from 'react';

let setHarnessStatus: ((status: ConnectivityStatus) => void) | null = null;

export function ConnectivityHarness({ initial = 'online', children }: { initial?: ConnectivityStatus; children: ReactNode }) {
  const [status, setStatus] = useState<ConnectivityStatus>(initial);

  useEffect(() => {
    setHarnessStatus = setStatus;
  }, []);

  const value: ConnectivityState = {
    status,
    isOnline: status === 'online',
    checkNow: async () => status,
    setWatchActive: () => undefined,
  };

  return <ConnectivityContext.Provider value={value}>{children}</ConnectivityContext.Provider>;
}

/** Changes the status the harness provides (inside `act`, so the effects that watch it run). */
export function setHarnessConnectivity(status: ConnectivityStatus) {
  act(() => {
    setHarnessStatus?.(status);
  });
}

/** The connection came back: the provider goes through a not-online state and then `online` (one transition). */
export function simulateConnectionBack() {
  setHarnessConnectivity('offline');
  setHarnessConnectivity('online');
}
