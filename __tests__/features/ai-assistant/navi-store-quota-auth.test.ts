/**
 * Navi store list and quota: everything comes from the session
 *
 * Stage 2 of restrict-unauthenticated-actions. Covers, per action: no session (error, nothing is
 * read), the session user is used even if the caller passes arguments, and the happy path. For the
 * quota, the plan comes from the session user's subscription and is FREE when there is none.
 * The data layer and the session are mocked; no database.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const NOT_AUTHENTICATED = 'auth.errors.notAuthenticated';

const requireAuth = mock(async (): Promise<unknown> => ({ dbUser: { id: 'session-user' } }));
const findUserStoresData = mock(async (_userId: string): Promise<unknown> => []);
const getSubscriptionByUserIdData = mock(async (_userId: string): Promise<unknown> => null);
const checkQuotaService = mock(async (_params: unknown): Promise<unknown> => ({
  used: 3,
  limit: 20,
  remaining: 17,
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));
mock.module('@/features/stores/data/find-user-stores.data', () => ({ findUserStoresData }));
mock.module('@/features/billing/data/getSubscriptionByUserId.data', () => ({ getSubscriptionByUserIdData }));
mock.module('@/features/ai-assistant/services/check-quota.service', () => ({ checkQuotaService }));

const { getNaviStoreListAction } = await import('@/features/ai-assistant/actions/get-navi-store-list.action');
const { getQuotaStatusAction } = await import('@/features/ai-assistant/actions/get-quota-status.action');

function noSession() {
  requireAuth.mockImplementation(async () => {
    throw new Error(NOT_AUTHENTICATED);
  });
}

beforeEach(() => {
  for (const fn of [requireAuth, findUserStoresData, getSubscriptionByUserIdData, checkQuotaService]) {
    fn.mockClear();
  }
  requireAuth.mockImplementation(async () => ({ dbUser: { id: 'session-user' } }));
  findUserStoresData.mockImplementation(async () => []);
  getSubscriptionByUserIdData.mockImplementation(async () => null);
  checkQuotaService.mockImplementation(async () => ({ used: 3, limit: 20, remaining: 17 }));
});

describe('getNaviStoreListAction', () => {
  it('no session: hasError and no store is read', async () => {
    noSession();

    const result = await getNaviStoreListAction();

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(NOT_AUTHENTICATED);
    expect(findUserStoresData).not.toHaveBeenCalled();
  });

  it('no session even if the caller sends a userId: still an error', async () => {
    noSession();

    const result = await (getNaviStoreListAction as (...args: unknown[]) => ReturnType<typeof getNaviStoreListAction>)(
      'otro-usuario'
    );

    expect(result.hasError).toBe(true);
    expect(findUserStoresData).not.toHaveBeenCalled();
  });

  it('uses the session user id, not an argument sent by the client', async () => {
    await (getNaviStoreListAction as (...args: unknown[]) => ReturnType<typeof getNaviStoreListAction>)(
      'otro-usuario'
    );

    expect(findUserStoresData).toHaveBeenCalledTimes(1);
    expect(findUserStoresData).toHaveBeenCalledWith('session-user');
  });

  it('happy path: maps owned and employee stores to id, name, subdomain and role only', async () => {
    findUserStoresData.mockImplementation(async () => [
      { id: 's1', name: 'Mia', subdomain: 'mia', role: 'owner', secret: 'x' },
      { id: 's2', name: 'Ajena', subdomain: 'ajena', role: 'employee', secret: 'y' },
    ]);

    const result = await getNaviStoreListAction();

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual([
      { id: 's1', name: 'Mia', subdomain: 'mia', role: 'owner' },
      { id: 's2', name: 'Ajena', subdomain: 'ajena', role: 'employee' },
    ] as never);
  });

  it('a person without stores gets an empty list, not an error', async () => {
    const result = await getNaviStoreListAction();

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual([]);
  });
});

describe('getQuotaStatusAction', () => {
  it('no session: hasError, no subscription and no quota are read', async () => {
    noSession();

    const result = await getQuotaStatusAction();

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(NOT_AUTHENTICATED);
    expect(getSubscriptionByUserIdData).not.toHaveBeenCalled();
    expect(checkQuotaService).not.toHaveBeenCalled();
  });

  it('uses the session user id and ignores userId and planType sent by the client', async () => {
    getSubscriptionByUserIdData.mockImplementation(async () => ({ accountType: 'FREE' }));

    await (getQuotaStatusAction as (...args: unknown[]) => ReturnType<typeof getQuotaStatusAction>)({
      userId: 'otro-usuario',
      planType: 'ENTERPRISE',
    });

    expect(getSubscriptionByUserIdData).toHaveBeenCalledWith('session-user');
    expect(checkQuotaService).toHaveBeenCalledTimes(1);
    expect(checkQuotaService).toHaveBeenCalledWith({ userId: 'session-user', planType: 'FREE' });
  });

  it('the plan comes from the subscription of the session user (PRO)', async () => {
    getSubscriptionByUserIdData.mockImplementation(async () => ({ accountType: 'PRO' }));

    const result = await getQuotaStatusAction();

    expect(result.hasError).toBe(false);
    expect(checkQuotaService).toHaveBeenCalledWith({ userId: 'session-user', planType: 'PRO' });
  });

  it('no subscription: the plan is FREE', async () => {
    getSubscriptionByUserIdData.mockImplementation(async () => null);

    await getQuotaStatusAction();

    expect(checkQuotaService).toHaveBeenCalledWith({ userId: 'session-user', planType: 'FREE' });
  });

  it('happy path: returns the quota status computed by the service', async () => {
    const result = await getQuotaStatusAction();

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual({ used: 3, limit: 20, remaining: 17 } as never);
  });

  it('the quota service failing becomes hasError (no throw to the client)', async () => {
    checkQuotaService.mockImplementation(async () => {
      throw new Error('boom');
    });

    const result = await getQuotaStatusAction();

    expect(result.hasError).toBe(true);
  });
});
