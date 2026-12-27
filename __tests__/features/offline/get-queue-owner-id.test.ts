/**
 * getQueueOwnerId Tests
 *
 * It keeps its name and signature (7 callers in the POS and the queue) and only delegates to `resolveLocalOwnerId`;
 * what it answers is whatever that answers, including `null`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

const resolveLocalOwnerId = mock(async (): Promise<string | null> => 'u1');

mock.module('@/features/offline/utils/resolve-local-owner-id', () => ({ resolveLocalOwnerId }));

const { getQueueOwnerId } = await import('@/features/sales/utils/get-queue-owner-id');

beforeEach(() => {
  resolveLocalOwnerId.mockReset();
  resolveLocalOwnerId.mockImplementation(async () => 'u1');
});

describe('getQueueOwnerId', () => {
  it('takes no arguments and returns the id of resolveLocalOwnerId', async () => {
    expect(getQueueOwnerId.length).toBe(0);
    expect(await getQueueOwnerId()).toBe('u1');
    expect(resolveLocalOwnerId).toHaveBeenCalledTimes(1);
  });

  it('null when nobody is signed in', async () => {
    resolveLocalOwnerId.mockImplementation(async () => null);

    expect(await getQueueOwnerId()).toBeNull();
  });

  it('adds no waiting of its own', async () => {
    const started = Date.now();

    await getQueueOwnerId();

    expect(Date.now() - started).toBeLessThan(200);
  });
});
