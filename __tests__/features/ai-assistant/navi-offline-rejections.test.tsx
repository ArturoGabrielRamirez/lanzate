/**
 * Navi / assistant server actions that run on mount: a rejection (no connection) must not escape
 *
 * Stage 2b hydration audit. The saved dashboard opens without network, so every action that fires on mount rejects
 * (`fetch failed`). Each one must swallow it: no unhandled rejection (it would reach `error.tsx` and replace the
 * saved screen), no thrown error, and the card must not spin for ever.
 * - `useNaviChat` -> `fetchQuota` (`getQuotaStatusAction`): the quota stays as it was (null).
 * - `useNaviStores` (`getNaviStoreListAction`): the list stays empty.
 * - `NaviChatCard` (`getNaviStoreListAction` + `getQuotaStatusAction`): `storesLoaded` ends true.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { act, cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';

const getQuotaStatusAction = mock(async (_input?: unknown): Promise<unknown> => ({ hasError: false, payload: null }));
const getNaviStoreListAction = mock(async (_userId?: string): Promise<unknown> => ({ hasError: false, payload: [] }));
const resetConversationAction = mock(async (_input?: unknown): Promise<unknown> => ({ hasError: false }));

mock.module('@/features/ai-assistant/actions/get-quota-status.action', () => ({ getQuotaStatusAction }));
mock.module('@/features/ai-assistant/actions/get-navi-store-list.action', () => ({ getNaviStoreListAction }));
mock.module('@/features/ai-assistant/actions/reset-conversation.action', () => ({ resetConversationAction }));

const { useNaviChat } = await import('@/features/ai-assistant/hooks/use-navi-chat');
const { useNaviStores } = await import('@/features/ai-assistant/hooks/use-navi-stores');
const { NaviChatCard } = await import('@/features/ai-assistant/components/lanzatito-chat-card/navi-chat-card');

const unhandled: unknown[] = [];
const onUnhandled = (reason: unknown) => {
  unhandled.push(reason);
};

const OFFLINE_ERROR = () => new TypeError('fetch failed');
const flushAsync = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 20));
});

beforeEach(() => {
  unhandled.length = 0;
  getQuotaStatusAction.mockReset();
  getNaviStoreListAction.mockReset();
  getQuotaStatusAction.mockImplementation(async () => ({ hasError: false, payload: null }));
  getNaviStoreListAction.mockImplementation(async () => ({ hasError: false, payload: [] }));
  process.on('unhandledRejection', onUnhandled);
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  process.off('unhandledRejection', onUnhandled);
});

function QuotaProbe() {
  const { quotaStatus } = useNaviChat({ storeId: null, userId: 'user-1', planType: 'FREE' as never });

  return <div data-testid="quota">{quotaStatus ? `quota:${JSON.stringify(quotaStatus)}` : 'no-quota'}</div>;
}

function StoresProbe({ onFallback = () => {} }: { onFallback?: (id: string | null) => void }) {
  const stores = useNaviStores('user-1', 'store-x', onFallback);

  return <div data-testid="stores">{stores.map((store) => store.id).join(',') || 'empty'}</div>;
}

describe('useNaviChat: fetchQuota on mount', () => {
  it('the action rejects: nothing is thrown, no unhandled rejection, the quota stays null', async () => {
    getQuotaStatusAction.mockImplementation(async () => {
      throw OFFLINE_ERROR();
    });

    render(<QuotaProbe />);
    await flushAsync();

    expect(getQuotaStatusAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('quota').textContent).toBe('no-quota');
    expect(unhandled).toEqual([]);
  });

  it('the action answers well: the quota is set (the happy path still works)', async () => {
    const payload = { allowed: true, remaining: 7, limit: 10 };

    getQuotaStatusAction.mockImplementation(async () => ({ hasError: false, payload }));

    render(<QuotaProbe />);

    await waitFor(() => expect(screen.getByTestId('quota').textContent).toBe(`quota:${JSON.stringify(payload)}`));
  });

  it('the action answers with an error: the quota stays null', async () => {
    getQuotaStatusAction.mockImplementation(async () => ({ hasError: true, payload: null }));

    render(<QuotaProbe />);
    await flushAsync();

    expect(screen.getByTestId('quota').textContent).toBe('no-quota');
  });
});

describe('useNaviStores: store list on mount', () => {
  it('the action rejects: nothing is thrown, no unhandled rejection, the list stays empty, no fallback', async () => {
    const onFallback = mock((_id: string | null) => {});

    getNaviStoreListAction.mockImplementation(async () => {
      throw OFFLINE_ERROR();
    });

    render(<StoresProbe onFallback={onFallback} />);
    await flushAsync();

    expect(getNaviStoreListAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('stores').textContent).toBe('empty');
    expect(onFallback).not.toHaveBeenCalled();
    expect(unhandled).toEqual([]);
  });

  it('the action answers well: the list is set (happy path)', async () => {
    getNaviStoreListAction.mockImplementation(async () => ({
      hasError: false,
      payload: [{ id: 'store-x', name: 'X', subdomain: 'x', role: 'OWNER' }],
    }));

    render(<StoresProbe />);

    await waitFor(() => expect(screen.getByTestId('stores').textContent).toBe('store-x'));
  });
});

describe('NaviChatCard: stores list on mount', () => {
  const props = { index: 0, storeId: 'store-1', userId: 'user-1', planType: 'FREE' as never };
  const spinner = () => document.querySelector('[data-slot="spinner"]');

  function expand() {
    fireEvent.click(screen.getByRole('button', { name: /Abrir/ }));
  }

  it('control: while the list is still loading, the expanded card shows the spinner', async () => {
    getNaviStoreListAction.mockImplementation(() => new Promise(() => {}));

    render(<NaviChatCard {...props} />);
    expand();
    await flushAsync();

    expect(spinner()).not.toBeNull();
  });

  it('the action rejects: no unhandled rejection and storesLoaded ends true (no endless spinner, the chat shows)', async () => {
    getNaviStoreListAction.mockImplementation(async () => {
      throw OFFLINE_ERROR();
    });

    render(<NaviChatCard {...props} />);
    expand();
    await flushAsync();

    expect(getNaviStoreListAction).toHaveBeenCalledTimes(1);
    expect(spinner()).toBeNull();
    expect(screen.getByRole('button', { name: 'Cerrar chat' })).toBeTruthy();
    expect(unhandled).toEqual([]);
  });

  it('the action rejects and both actions of the card fail: the card still renders and can be closed', async () => {
    getNaviStoreListAction.mockImplementation(async () => {
      throw OFFLINE_ERROR();
    });
    getQuotaStatusAction.mockImplementation(async () => {
      throw OFFLINE_ERROR();
    });

    render(<NaviChatCard {...props} />);
    expand();
    await flushAsync();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar chat' }));
    await flushAsync();

    expect(unhandled).toEqual([]);
  });

  it('unmounting before the rejection arrives does not update state nor leak a rejection', async () => {
    let fail: (error: unknown) => void = () => {};

    getNaviStoreListAction.mockImplementation(() => new Promise((_resolve, reject) => (fail = reject)));

    const { unmount } = render(<NaviChatCard {...props} />);

    unmount();
    fail(OFFLINE_ERROR());
    await flushAsync();

    expect(unhandled).toEqual([]);
  });

  it('the action answers well with one store: it is chosen and the card stops loading (happy path)', async () => {
    getNaviStoreListAction.mockImplementation(async () => ({
      hasError: false,
      payload: [{ id: 'store-1', name: 'Uno', subdomain: 'uno', role: 'OWNER' }],
    }));

    render(<NaviChatCard {...props} />);
    expand();
    await flushAsync();

    expect(spinner()).toBeNull();
  });
});
