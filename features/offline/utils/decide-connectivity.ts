import type { ConnectivityStatus } from '@/features/offline/types/connectivity.types'

/**
 * Connectivity status from what the browser says (`navigator.onLine`) and what the server answered to the ping:
 * no network → `offline`; network but the ping failed → `unreachable`; ping answered → `online`.
 */
export function decideConnectivity({ onLine, pingOk }: { onLine: boolean; pingOk: boolean }): ConnectivityStatus {
  if (!onLine) {
    return 'offline'
  }

  return pingOk ? 'online' : 'unreachable'
}
