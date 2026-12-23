/**
 * Navi conversations: auth and ownership of the two history actions
 *
 * Stage 1 of restrict-unauthenticated-actions. Covers, per action: no session, store without
 * access (also an employee that lost it), someone else's conversation (same answer as a missing
 * one), and the happy path. The data layer and the session are mocked; no database.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const NOT_AUTHENTICATED = 'auth.errors.notAuthenticated';
const STORE_NOT_FOUND = 'errors.store.notFound';

const requireAuth = mock(async (): Promise<unknown> => ({ dbUser: { id: 'session-user' } }));
const getNaviStoreAccessData = mock(async (_userId: string, _storeId: string): Promise<unknown> => ({
  isOwner: true,
  permissions: null,
  storeName: 'Tienda',
}));
const listConversationsForStore = mock(async (_params: unknown): Promise<unknown> => []);
const findConversationForUserData = mock(async (_id: string, _userId: string): Promise<unknown> => ({
  id: 'conv-1',
  storeId: 'store-1',
}));
const getConversationMessagesData = mock(async (_id: string, _opts: unknown): Promise<unknown> => ({
  messages: [{ id: 'm1', role: 'user', content: 'hola' }],
  summary: null,
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));
mock.module('@/features/ai-assistant/data/get-navi-store-access.data', () => ({ getNaviStoreAccessData }));
mock.module('@/features/ai-assistant/data/list-conversations-for-store.data', () => ({ listConversationsForStore }));
mock.module('@/features/ai-assistant/data/find-conversation-for-user.data', () => ({ findConversationForUserData }));
mock.module('@/features/ai-assistant/data/get-conversation-messages.data', () => ({ getConversationMessagesData }));

const { listConversationsAction } = await import('@/features/ai-assistant/actions/list-conversations.action');
const { loadConversationHistoryAction } = await import('@/features/ai-assistant/actions/load-conversation-history.action');

beforeEach(() => {
  for (const fn of [requireAuth, getNaviStoreAccessData, listConversationsForStore, findConversationForUserData, getConversationMessagesData]) {
    fn.mockClear();
  }
  requireAuth.mockImplementation(async () => ({ dbUser: { id: 'session-user' } }));
  getNaviStoreAccessData.mockImplementation(async () => ({ isOwner: true, permissions: null, storeName: 'Tienda' }));
  listConversationsForStore.mockImplementation(async () => []);
  findConversationForUserData.mockImplementation(async () => ({ id: 'conv-1', storeId: 'store-1' }));
});

describe('listConversationsAction', () => {
  it('no session: hasError and nothing is read', async () => {
    requireAuth.mockImplementation(async () => {
      throw new Error(NOT_AUTHENTICATED);
    });

    const result = await listConversationsAction({ storeId: 'store-1' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(NOT_AUTHENTICATED);
    expect(getNaviStoreAccessData).not.toHaveBeenCalled();
    expect(listConversationsForStore).not.toHaveBeenCalled();
  });

  it('empty storeId: validation error, nothing is read', async () => {
    const result = await listConversationsAction({ storeId: '   ' });

    expect(result.hasError).toBe(true);
    expect(listConversationsForStore).not.toHaveBeenCalled();
  });

  it('store without access (or an employee that lost it): store not found and no listing', async () => {
    getNaviStoreAccessData.mockImplementation(async () => null);

    const result = await listConversationsAction({ storeId: 'store-ajena' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_NOT_FOUND);
    expect(getNaviStoreAccessData).toHaveBeenCalledWith('session-user', 'store-ajena');
    expect(listConversationsForStore).not.toHaveBeenCalled();
  });

  it('with access: lists with the session userId, not one sent by the client', async () => {
    const items = [{ id: 'c1' }];
    listConversationsForStore.mockImplementation(async () => items);

    const result = await listConversationsAction({ storeId: 'store-1', userId: 'otro-usuario' } as never);

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual({ conversations: items } as never);
    expect(listConversationsForStore).toHaveBeenCalledTimes(1);
    expect(listConversationsForStore).toHaveBeenCalledWith({ storeId: 'store-1', userId: 'session-user' });
  });
});

describe('loadConversationHistoryAction', () => {
  it('no session: hasError and no lookup', async () => {
    requireAuth.mockImplementation(async () => {
      throw new Error(NOT_AUTHENTICATED);
    });

    const result = await loadConversationHistoryAction({ conversationId: 'conv-1' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(NOT_AUTHENTICATED);
    expect(findConversationForUserData).not.toHaveBeenCalled();
    expect(getConversationMessagesData).not.toHaveBeenCalled();
  });

  it('empty conversationId: validation error, no lookup', async () => {
    const result = await loadConversationHistoryAction({ conversationId: '' });

    expect(result.hasError).toBe(true);
    expect(findConversationForUserData).not.toHaveBeenCalled();
  });

  it("someone else's conversation: store not found, messages are not read", async () => {
    findConversationForUserData.mockImplementation(async () => null);

    const result = await loadConversationHistoryAction({ conversationId: 'conv-ajena' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_NOT_FOUND);
    expect(findConversationForUserData).toHaveBeenCalledWith('conv-ajena', 'session-user');
    expect(getNaviStoreAccessData).not.toHaveBeenCalled();
    expect(getConversationMessagesData).not.toHaveBeenCalled();
  });

  it('missing and foreign conversations give the exact same answer', async () => {
    // Both come back from the data layer as null: the action cannot tell them apart.
    findConversationForUserData.mockImplementation(async () => null);
    const missing = await loadConversationHistoryAction({ conversationId: 'no-existe' });
    const foreign = await loadConversationHistoryAction({ conversationId: 'de-otro' });

    expect(foreign).toEqual(missing);
  });

  it('own conversation but the person lost access to the store (employee removed, store closed): error, no messages', async () => {
    getNaviStoreAccessData.mockImplementation(async () => null);

    const result = await loadConversationHistoryAction({ conversationId: 'conv-1' });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_NOT_FOUND);
    expect(getNaviStoreAccessData).toHaveBeenCalledWith('session-user', 'store-1');
    expect(getConversationMessagesData).not.toHaveBeenCalled();
  });

  it('own conversation with access: returns the messages', async () => {
    const result = await loadConversationHistoryAction({ conversationId: 'conv-1' });

    expect(result.hasError).toBe(false);
    expect(getConversationMessagesData).toHaveBeenCalledTimes(1);
    expect((getConversationMessagesData.mock.calls[0] as unknown[])[0]).toBe('conv-1');
    expect((result.payload as { messages: unknown[] }).messages).toHaveLength(1);
  });
});
