/**
 * Navi conversations: the `where` of the two queries (mandatory, stage 1)
 *
 * The actions are tested with the data layer mocked, so removing `userId` from a query would
 * leave them green. Here `prisma` is the mock and the received `where` is what is checked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const findMany = mock(async (_args: unknown): Promise<unknown[]> => []);
const findFirst = mock(async (_args: unknown): Promise<unknown> => null);
const count = mock(async (_args: unknown): Promise<number> => 0);

mock.module('@/lib/prisma', () => ({
  prisma: { aiConversation: { findMany, findFirst }, aiMessage: { count, findMany, findFirst } },
}));

const { listConversationsForStore } = await import('@/features/ai-assistant/data/list-conversations-for-store.data');
const { findConversationForUserData } = await import('@/features/ai-assistant/data/find-conversation-for-user.data');

beforeEach(() => {
  findMany.mockClear();
  findFirst.mockClear();
  findMany.mockImplementation(async () => []);
  findFirst.mockImplementation(async () => null);
});

describe('listConversationsForStore', () => {
  it('queries aiConversation.findMany with storeId and userId in the where', async () => {
    await listConversationsForStore({ storeId: 'store-1', userId: 'user-1' });

    const call = findMany.mock.calls.find((args) => (args[0] as { where?: { storeId?: string } })?.where?.storeId);
    expect(call).toBeDefined();
    const where = (call![0] as { where: Record<string, unknown> }).where;
    expect(where.storeId).toBe('store-1');
    expect(where.userId).toBe('user-1');
  });
});

describe('findConversationForUserData', () => {
  it('queries aiConversation.findFirst with exactly { id, userId }', async () => {
    await findConversationForUserData('conv-1', 'user-1');

    expect(findFirst).toHaveBeenCalledTimes(1);
    const args = findFirst.mock.calls[0][0] as { where: unknown };
    expect(args.where).toEqual({ id: 'conv-1', userId: 'user-1' });
  });

  it('returns null when the query finds nothing (missing and foreign look the same)', async () => {
    expect(await findConversationForUserData('conv-x', 'user-1')).toBeNull();
  });

  it('returns the row when found', async () => {
    findFirst.mockImplementation(async () => ({ id: 'conv-1', storeId: 'store-1' }));
    expect(await findConversationForUserData('conv-1', 'user-1')).toEqual({ id: 'conv-1', storeId: 'store-1' });
  });
});
