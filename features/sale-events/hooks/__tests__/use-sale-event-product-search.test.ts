/**
 * Unit tests for useSaleEventProductSearch hook.
 *
 * Tests the debounce behavior, minimum query length threshold,
 * and integration with getProductsAction.
 *
 * Environment: happy-dom (required for React hook rendering via renderHook).
 * A small fake clock (below) controls the 300 ms debounce window: Bun 1.2
 * has no timers that can be advanced.
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock, vi } from 'bun:test';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockGetProductsAction = vi.fn();

mock.module('@/features/products/actions/get-products.action', () => ({
  getProductsAction: (...args: unknown[]) => mockGetProductsAction(...args),
}));

// ─── Import after mock ────────────────────────────────────────────────────────
// Dynamic: a static import is hoisted above mock.module

const { useSaleEventProductSearch } = await import('@/features/sale-events/hooks/use-sale-event-product-search');

// ─── Fake clock ───────────────────────────────────────────────────────────────
// Replaces setTimeout / clearTimeout while a test runs; advanceTimersByTime runs
// every callback that comes due, in order.

const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
let clockNow = 0;
let nextTimerId = 0;
let pendingTimers: { id: number; at: number; callback: () => void }[] = [];

function useFakeTimers() {
  clockNow = 0;
  pendingTimers = [];
  globalThis.setTimeout = ((callback: () => void, delay = 0) => {
    nextTimerId += 1;
    pendingTimers.push({ id: nextTimerId, at: clockNow + delay, callback });
    return nextTimerId;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((id: number) => {
    pendingTimers = pendingTimers.filter((timer) => timer.id !== id);
  }) as unknown as typeof clearTimeout;
}

function useRealTimers() {
  globalThis.setTimeout = realSetTimeout;
  globalThis.clearTimeout = realClearTimeout;
  pendingTimers = [];
}

function advanceTimersByTime(ms: number) {
  const target = clockNow + ms;
  for (;;) {
    const due = pendingTimers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at)[0];
    if (!due) break;
    pendingTimers = pendingTimers.filter((timer) => timer !== due);
    clockNow = due.at;
    due.callback();
  }
  clockNow = target;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STORE_ID = 'store-001';

function makeSuccessResult(ids: string[] = ['p1']) {
  return {
    hasError: false,
    payload: {
      data: ids.map((id) => ({
        id,
        name: `Product ${id}`,
        storeId: STORE_ID,
        images: [],
        variants: [],
      })),
      total: ids.length,
      page: 1,
      pageSize: 25,
      totalPages: 1,
      totalAll: ids.length,
    },
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useSaleEventProductSearch', () => {
  beforeEach(() => {
    useFakeTimers();
    mockGetProductsAction.mockResolvedValue(makeSuccessResult());
  });

  afterEach(() => {
    useRealTimers();
    vi.clearAllMocks();
  });

  it('does not call getProductsAction when query.trim().length < 2', async () => {
    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    await act(async () => {
      result.current.setQuery('a');
    });

    // Advance past the debounce window — no call should happen
    await act(async () => {
      advanceTimersByTime(500);
    });

    expect(mockGetProductsAction).not.toHaveBeenCalled();
  });

  it('calls getProductsAction after the debounce delay when query.trim().length >= 2', async () => {
    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    await act(async () => {
      result.current.setQuery('te');
    });

    await act(async () => {
      advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(mockGetProductsAction).toHaveBeenCalledWith({
      storeId: STORE_ID,
      search: 'te',
      page: 1,
      pageSize: 25,
    });
  });

  it('results is empty when query is empty', () => {
    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    expect(result.current.query).toBe('');
    expect(result.current.results).toEqual([]);
  });

  it('isPending is true while a transition is in progress', async () => {
    let resolveAction!: (value: ReturnType<typeof makeSuccessResult>) => void;
    const pendingPromise = new Promise<ReturnType<typeof makeSuccessResult>>((resolve) => {
      resolveAction = resolve;
    });
    mockGetProductsAction.mockReturnValueOnce(pendingPromise);

    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    // Set query and fire the debounce — startTransition begins but promise is unresolved
    act(() => {
      result.current.setQuery('abc');
    });

    act(() => {
      advanceTimersByTime(300);
    });

    // isPending should be true: transition is started but async action not yet resolved
    expect(result.current.isPending).toBe(true);

    // Resolve the action and verify isPending returns to false
    await act(async () => {
      resolveAction(makeSuccessResult());
      await Promise.resolve();
    });

    expect(result.current.isPending).toBe(false);
  });

  it('does not call getProductsAction before the debounce delay elapses', async () => {
    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    await act(async () => {
      result.current.setQuery('search');
    });

    // Advance only 200 ms — less than the 300 ms debounce
    await act(async () => {
      advanceTimersByTime(200);
    });

    expect(mockGetProductsAction).not.toHaveBeenCalled();

    // Now complete the debounce window
    await act(async () => {
      advanceTimersByTime(100);
      await Promise.resolve();
    });

    expect(mockGetProductsAction).toHaveBeenCalledTimes(1);
  });

  it('results array is populated from getProductsAction response data', async () => {
    const productIds = ['p1', 'p2', 'p3'];
    mockGetProductsAction.mockResolvedValue(makeSuccessResult(productIds));

    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    await act(async () => {
      result.current.setQuery('mate');
    });

    await act(async () => {
      advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(result.current.results).toHaveLength(3);
    expect(result.current.results.map((r) => r.id)).toEqual(productIds);
  });

  it('results are cleared immediately when query drops below minimum length', async () => {
    // First, populate results with a valid query
    mockGetProductsAction.mockResolvedValue(makeSuccessResult(['p1', 'p2']));

    const { result } = renderHook(() => useSaleEventProductSearch(STORE_ID));

    await act(async () => {
      result.current.setQuery('ab');
    });

    await act(async () => {
      advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(result.current.results).toHaveLength(2);

    // Drop below threshold — results must be cleared synchronously (no debounce)
    await act(async () => {
      result.current.setQuery('a');
    });

    expect(result.current.results).toHaveLength(0);
  });
});
