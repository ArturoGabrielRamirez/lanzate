"use client"

import { useConnectivity } from '@/features/offline/hooks/use-connectivity'

/**
 * Whether the app has a connection: `useConnectivity().isOnline` (the browser reports a network and the server
 * answered the ping). Kept as a short name for the buttons that only need the yes/no; there is one source of the
 * state (spec 4.10). Without `ConnectivityProvider` it is `navigator.onLine` plus the events.
 */
export function useIsOnline(): boolean {
  return useConnectivity().isOnline
}
