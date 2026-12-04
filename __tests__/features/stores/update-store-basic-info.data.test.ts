/**
 * updateStoreBasicInfoData (settings reorganization, stage 7)
 *
 * The write re-asserts `deletedAt: null` through updateMany, and throws CLOSED when no row matched
 * (a closed store, or one that disappeared). Prisma is mocked: nothing reaches a database.
 */
import { beforeEach, describe, expect, it, mock } from 'bun:test';

const updateManyCalls: Array<Record<string, unknown>> = [];
let updateManyCount = 1;

mock.module('@/lib/prisma', () => ({
  prisma: {
    store: {
      updateMany: async (args: Record<string, unknown>) => {
        updateManyCalls.push(args);
        return { count: updateManyCount };
      },
    },
  },
}));

const { updateStoreBasicInfoData } = await import('@/features/stores/data/update-store-basic-info.data');
const { STORE_ERROR_MESSAGES } = await import('@/features/stores/constants/messages');

beforeEach(() => {
  updateManyCalls.length = 0;
  updateManyCount = 1;
});

describe('updateStoreBasicInfoData', () => {
  it('writes name and description filtering by id and deletedAt: null', async () => {
    await updateStoreBasicInfoData('s1', { name: 'Nuevo', description: 'Desc' });

    expect(updateManyCalls).toHaveLength(1);
    expect(updateManyCalls[0]).toEqual({
      where: { id: 's1', deletedAt: null },
      data: { name: 'Nuevo', description: 'Desc' },
    });
  });

  it('writes a null description as null', async () => {
    await updateStoreBasicInfoData('s1', { name: 'Nuevo', description: null });
    expect((updateManyCalls[0]!.data as Record<string, unknown>).description).toBeNull();
  });

  it('writes nothing but name and description', async () => {
    await updateStoreBasicInfoData('s1', { name: 'Nuevo', description: null });
    expect(Object.keys(updateManyCalls[0]!.data as object).sort()).toEqual(['description', 'name']);
  });

  it('throws CLOSED when no row matched (closed store)', async () => {
    updateManyCount = 0;
    let thrown: unknown = null;
    try {
      await updateStoreBasicInfoData('s1', { name: 'Nuevo', description: null });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe(STORE_ERROR_MESSAGES.CLOSED);
  });
});
