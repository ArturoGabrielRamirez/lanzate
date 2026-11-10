export interface StallWatchdog {
  /** Starts the timer again: call it each time data arrives. */
  arm: () => void;
  /** Stops it for good. */
  clear: () => void;
  /** True once the timer went off. */
  readonly fired: boolean;
}
