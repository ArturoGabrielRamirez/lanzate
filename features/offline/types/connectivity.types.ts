/**
 * `online`: the browser reports a network and the server answered the ping. `offline`: `navigator.onLine` is false.
 * `unreachable`: the browser reports a network but the server did not answer (Wi-Fi with no way out).
 */
export type ConnectivityStatus = 'online' | 'offline' | 'unreachable'

export interface ConnectivityState {
  status: ConnectivityStatus
  /** `status === 'online'`. */
  isOnline: boolean
  /** Pings now (the queue sync and the buttons call it after a failure). Resolves with the new status. */
  checkNow: () => Promise<ConnectivityStatus>
  /** The queue provider says whether something waits to be uploaded: it keeps the periodic ping going while online. */
  setWatchActive: (active: boolean) => void
}
