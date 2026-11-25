/**
 * Navi bubble vs. modals
 *
 * The proactive bubble used to float over dialogs and drawers (it sat at z-[98], above every z-50
 * layer) and could pop up while the user was editing something. These tests cover the two pieces
 * of the fix:
 * - useIsModalOpen follows the `data-scroll-locked` attribute Radix puts on <body> for any open
 *   dialog / drawer / sheet / modal menu.
 * - useNaviBubble never shows while blocked, hides if it becomes blocked, and starts the delay over
 *   once it unblocks (so it doesn't appear the instant a dialog closes).
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { act, renderHook } from '@/__tests__/helpers/render-with-intl';
import { BUBBLE_DELAY_MS, BUBBLE_STORAGE_KEY } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { useNaviBubble } from '@/features/ai-assistant/hooks/use-navi-bubble';
import { useIsModalOpen } from '@/features/global/hooks/use-is-modal-open';

// Bun 1.2 has no jest.advanceTimersByTime, so the bubble's long timers (>= 1s) run on a tiny manual
// clock. Short timers (React, happy-dom internals) keep using the real ones.
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let now = 0;
let nextId = 1;
let pending = new Map<number, { at: number; fn: () => void }>();

function installClock() {
  now = 0;
  pending = new Map();
  globalThis.setTimeout = ((fn: () => void, ms = 0, ...args: unknown[]) => {
    if (ms < 1_000) return realSetTimeout(fn, ms, ...args);
    const id = nextId++;
    pending.set(id, { at: now + ms, fn });
    return id;
  }) as typeof setTimeout;
  globalThis.clearTimeout = ((id?: number) => {
    if (typeof id === 'number' && pending.delete(id)) return;
    realClearTimeout(id as unknown as Parameters<typeof clearTimeout>[0]);
  }) as typeof clearTimeout;
}

function uninstallClock() {
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
}

function advance(ms: number) {
  const target = now + ms;
  for (;;) {
    const due = [...pending.entries()].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
    if (!due) break;
    pending.delete(due[0]);
    now = due[1].at;
    due[1].fn();
  }
  now = target;
}

// happy-dom delivers MutationObserver records asynchronously
const flushObservers = () => new Promise((resolve) => realSetTimeout(resolve, 10));

describe('useIsModalOpen', () => {
  afterEach(() => {
    document.body.removeAttribute('data-scroll-locked');
  });

  it('is false when no modal layer has locked the body', () => {
    const { result } = renderHook(() => useIsModalOpen());
    expect(result.current).toBe(false);
  });

  it('is true when the body is already locked on mount', () => {
    document.body.setAttribute('data-scroll-locked', '1');
    const { result } = renderHook(() => useIsModalOpen());
    expect(result.current).toBe(true);
  });

  it('follows the lock as a dialog opens, nests and closes', async () => {
    const { result } = renderHook(() => useIsModalOpen());

    await act(async () => { document.body.setAttribute('data-scroll-locked', '1'); await flushObservers(); });
    expect(result.current).toBe(true);

    // A second layer only bumps the counter: still open
    await act(async () => { document.body.setAttribute('data-scroll-locked', '2'); await flushObservers(); });
    expect(result.current).toBe(true);

    await act(async () => { document.body.removeAttribute('data-scroll-locked'); await flushObservers(); });
    expect(result.current).toBe(false);
  });
});

describe('useNaviBubble blocking', () => {
  beforeEach(() => {
    // The test DOM may not provide localStorage; the hook already tolerates that
    try { localStorage.removeItem(BUBBLE_STORAGE_KEY); } catch {}
    installClock();
  });

  afterEach(() => {
    uninstallClock();
  });

  it('shows the bubble after the delay when nothing blocks it', async () => {
    const { result } = renderHook(() => useNaviBubble(false));

    await act(async () => { advance(BUBBLE_DELAY_MS); });

    expect(result.current.isVisible).toBe(true);
  });

  it('never shows the bubble while blocked (panel or modal open, or no trigger)', async () => {
    const { result } = renderHook(() => useNaviBubble(true));

    await act(async () => { advance(BUBBLE_DELAY_MS * 3); });

    expect(result.current.isVisible).toBe(false);
  });

  it('hides a visible bubble as soon as it becomes blocked', async () => {
    const { result, rerender } = renderHook(({ blocked }) => useNaviBubble(blocked), {
      initialProps: { blocked: false },
    });

    await act(async () => { advance(BUBBLE_DELAY_MS); });
    expect(result.current.isVisible).toBe(true);

    rerender({ blocked: true });

    expect(result.current.isVisible).toBe(false);
  });

  it('starts the full delay over after it unblocks', async () => {
    const { result, rerender } = renderHook(({ blocked }) => useNaviBubble(blocked), {
      initialProps: { blocked: false },
    });

    // Almost due, then a dialog opens and closes
    await act(async () => { advance(BUBBLE_DELAY_MS - 1_000); });
    rerender({ blocked: true });
    rerender({ blocked: false });

    await act(async () => { advance(1_000); });
    expect(result.current.isVisible).toBe(false);

    await act(async () => { advance(BUBBLE_DELAY_MS - 1_000); });
    expect(result.current.isVisible).toBe(true);
  });
});
