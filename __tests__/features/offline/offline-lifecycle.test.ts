/**
 * offline-lifecycle Tests (epochs, "closing" state and the BroadcastChannel between tabs)
 *
 * The module keeps its state per tab (module-level variables), so every test loads a fresh copy of it (a query
 * string on the import) with a fake `BroadcastChannel` that delivers between the instances of the same name, like
 * two tabs of one origin. `markOfflineClosing` / `markOfflineClosed` raise the epoch; `isOfflineClosing` is true
 * between them and expires after `OFFLINE_CLOSING_TIMEOUT_MS`.
 */

import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';

import { OFFLINE_CLOSING_TIMEOUT_MS, OFFLINE_LIFECYCLE_CHANNEL } from '@/features/offline/constants/offline.constants';

type Lifecycle = typeof import('@/features/offline/utils/offline-lifecycle');

const registry = new Map<string, FakeChannel[]>();
const posted: Array<{ name: string; data: unknown }> = [];

class FakeChannel {
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor(readonly name: string) {
    registry.set(name, [...(registry.get(name) ?? []), this]);
  }

  postMessage(data: unknown) {
    posted.push({ name: this.name, data });

    for (const other of registry.get(this.name) ?? []) {
      if (other !== this) {
        other.onmessage?.({ data } as MessageEvent);
      }
    }
  }

  close() {}
}

const realChannel = globalThis.BroadcastChannel;
let loads = 0;

async function freshLifecycle(): Promise<Lifecycle> {
  loads += 1;

  return (await import(`@/features/offline/utils/offline-lifecycle?fresh=${loads}`)) as Lifecycle;
}

/** What another tab does: it opens the channel by name and posts. */
function otherTab() {
  return new FakeChannel(OFFLINE_LIFECYCLE_CHANNEL);
}

beforeEach(() => {
  registry.clear();
  posted.length = 0;
  (globalThis as { BroadcastChannel: unknown }).BroadcastChannel = FakeChannel;
});

afterEach(() => {
  (globalThis as { BroadcastChannel: unknown }).BroadcastChannel = realChannel;
});

describe('offline-lifecycle epochs', () => {
  it('starts at the same epoch for every capture, and a captured epoch is current until something marks', async () => {
    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();

    expect(lifecycle.captureOfflineEpoch()).toBe(captured);
    expect(lifecycle.isEpochCurrent(captured)).toBe(true);
  });

  it('markOfflineClosing raises the epoch (what was captured before is no longer current)', async () => {
    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();

    lifecycle.markOfflineClosing();

    expect(lifecycle.isEpochCurrent(captured)).toBe(false);
    expect(lifecycle.captureOfflineEpoch()).toBe(captured + 1);
  });

  it('markOfflineClosed raises it again: a job that started during the clearing is cut too', async () => {
    const lifecycle = await freshLifecycle();

    lifecycle.markOfflineClosing();

    const duringClearing = lifecycle.captureOfflineEpoch();

    lifecycle.markOfflineClosed();

    expect(lifecycle.isEpochCurrent(duringClearing)).toBe(false);
    expect(lifecycle.captureOfflineEpoch()).toBe(duringClearing + 1);
  });

  it('a job that starts after the clearing ended keeps a current epoch', async () => {
    const lifecycle = await freshLifecycle();

    lifecycle.markOfflineClosing();
    lifecycle.markOfflineClosed();

    const after = lifecycle.captureOfflineEpoch();

    expect(lifecycle.isEpochCurrent(after)).toBe(true);
  });
});

describe('offline-lifecycle closing state', () => {
  it('isOfflineClosing is true only between closing and closed', async () => {
    const lifecycle = await freshLifecycle();

    expect(lifecycle.isOfflineClosing()).toBe(false);
    lifecycle.markOfflineClosing();
    expect(lifecycle.isOfflineClosing()).toBe(true);
    lifecycle.markOfflineClosed();
    expect(lifecycle.isOfflineClosing()).toBe(false);
  });

  it('expires after OFFLINE_CLOSING_TIMEOUT_MS (10 s) in case the tab that was closing died', async () => {
    const lifecycle = await freshLifecycle();
    const start = 1_000_000;
    const now = spyOn(Date, 'now').mockReturnValue(start);

    try {
      lifecycle.markOfflineClosing();
      now.mockReturnValue(start + OFFLINE_CLOSING_TIMEOUT_MS - 1);
      expect(lifecycle.isOfflineClosing()).toBe(true);
      now.mockReturnValue(start + OFFLINE_CLOSING_TIMEOUT_MS);
      expect(lifecycle.isOfflineClosing()).toBe(false);
      // Once expired it stays false (the state was reset), even if the clock went back.
      now.mockReturnValue(start);
      expect(lifecycle.isOfflineClosing()).toBe(false);
    } finally {
      now.mockRestore();
    }
  });

  it('expiring does not touch the epoch: what was captured before is still cut', async () => {
    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();
    const start = 5_000;
    const now = spyOn(Date, 'now').mockReturnValue(start);

    try {
      lifecycle.markOfflineClosing();
      now.mockReturnValue(start + OFFLINE_CLOSING_TIMEOUT_MS + 1);
      expect(lifecycle.isOfflineClosing()).toBe(false);
      expect(lifecycle.isEpochCurrent(captured)).toBe(false);
    } finally {
      now.mockRestore();
    }
  });

  it('resetOfflineClosing clears the state without touching the epoch', async () => {
    const lifecycle = await freshLifecycle();
    const before = lifecycle.captureOfflineEpoch();

    lifecycle.markOfflineClosing();
    lifecycle.resetOfflineClosing();

    expect(lifecycle.isOfflineClosing()).toBe(false);
    expect(lifecycle.captureOfflineEpoch()).toBe(before + 1);
  });
});

describe('offline-lifecycle between tabs (BroadcastChannel)', () => {
  it('tells the other tabs "closing" and "closing-done", in that order', async () => {
    const lifecycle = await freshLifecycle();

    lifecycle.markOfflineClosing();
    lifecycle.markOfflineClosed();

    expect(posted.map((entry) => entry.data)).toEqual(['closing', 'closing-done']);
    expect(posted.every((entry) => entry.name === OFFLINE_LIFECYCLE_CHANNEL)).toBe(true);
  });

  it('a "closing" from another tab raises the epoch and puts this tab in the closing state', async () => {
    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();

    otherTab().postMessage('closing');

    expect(lifecycle.isEpochCurrent(captured)).toBe(false);
    expect(lifecycle.isOfflineClosing()).toBe(true);
  });

  it('a "closing-done" from another tab raises the epoch again and leaves the closing state', async () => {
    const lifecycle = await freshLifecycle();
    const sender = otherTab();

    sender.postMessage('closing');

    const duringClearing = lifecycle.captureOfflineEpoch();

    sender.postMessage('closing-done');

    expect(lifecycle.isEpochCurrent(duringClearing)).toBe(false);
    expect(lifecycle.isOfflineClosing()).toBe(false);
  });

  it('an unknown message changes nothing', async () => {
    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();

    otherTab().postMessage('hello');
    otherTab().postMessage({ type: 'closing' });

    expect(lifecycle.isEpochCurrent(captured)).toBe(true);
    expect(lifecycle.isOfflineClosing()).toBe(false);
  });

  it('a tab that never clears still hears the others (the channel opens on first use of any function)', async () => {
    const lifecycle = await freshLifecycle();

    expect(registry.get(OFFLINE_LIFECYCLE_CHANNEL) ?? []).toHaveLength(0);
    lifecycle.captureOfflineEpoch();
    expect(registry.get(OFFLINE_LIFECYCLE_CHANNEL)).toHaveLength(1);
  });

  it('a tab that opens during a clearing does not know about it (state is not synchronized on open)', async () => {
    otherTab().postMessage('closing');

    const lifecycle = await freshLifecycle();

    expect(lifecycle.isOfflineClosing()).toBe(false);
  });
});

describe('offline-lifecycle without BroadcastChannel', () => {
  it('works per tab: no channel, no throw, epochs and closing state still work', async () => {
    (globalThis as { BroadcastChannel: unknown }).BroadcastChannel = undefined;

    const lifecycle = await freshLifecycle();
    const captured = lifecycle.captureOfflineEpoch();

    expect(() => lifecycle.markOfflineClosing()).not.toThrow();
    expect(lifecycle.isEpochCurrent(captured)).toBe(false);
    expect(lifecycle.isOfflineClosing()).toBe(true);
    expect(() => lifecycle.markOfflineClosed()).not.toThrow();
    expect(lifecycle.isOfflineClosing()).toBe(false);
    expect(posted).toEqual([]);
  });

  it('a channel that cannot be created (constructor throws) is tolerated with a warning', async () => {
    class ThrowingChannel {
      constructor() {
        throw new Error('SecurityError');
      }
    }

    (globalThis as { BroadcastChannel: unknown }).BroadcastChannel = ThrowingChannel;

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const lifecycle = await freshLifecycle();

      expect(() => lifecycle.markOfflineClosing()).not.toThrow();
      expect(lifecycle.isOfflineClosing()).toBe(true);
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('a postMessage that throws is tolerated with a warning', async () => {
    class BrokenChannel {
      onmessage: unknown = null;
      postMessage() {
        throw new Error('DataCloneError');
      }
    }

    (globalThis as { BroadcastChannel: unknown }).BroadcastChannel = BrokenChannel;

    const warn = spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const lifecycle = await freshLifecycle();
      const captured = lifecycle.captureOfflineEpoch();

      expect(() => lifecycle.markOfflineClosing()).not.toThrow();
      expect(lifecycle.isEpochCurrent(captured)).toBe(false);
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
