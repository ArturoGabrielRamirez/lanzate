import type { StallWatchdog } from '@/features/ai-assistant/types/stall-watchdog.types';

/**
 * A timer that goes off when nothing happens for `ms`. `arm()` starts it again (call it each time
 * data arrives), `clear()` stops it for good. For the chat: a stream that never delivers a chunk left
 * the panel on "writing" forever; with this the panel gives up and says so.
 */
export function createStallWatchdog(ms: number, onStall: () => void): StallWatchdog {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fired = false;

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  return {
    arm: () => {
      clear();
      timer = setTimeout(() => {
        fired = true;
        timer = null;
        onStall();
      }, ms);
    },
    clear,
    get fired() {
      return fired;
    },
  };
}
