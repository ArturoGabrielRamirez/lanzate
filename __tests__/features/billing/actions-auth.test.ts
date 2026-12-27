/**
 * Billing read actions: session and own subscription
 *
 * Stage 6 of restrict-unauthenticated-actions. Covers getBillingHistoryAction and
 * getSubscriptionStatusAction: no session, someone else's subscription (same answer as a
 * missing one), own subscription, user without subscription (FREE). Also checks that
 * logPlanChangeAction is no longer exported. Session, data and service layers are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const NOT_AUTHENTICATED = 'billing.errors.notAuthenticated';
const SUBSCRIPTION_NOT_FOUND = 'billing.errors.subscriptionNotFound';

const OWNER_ID = 'user-owner';
const OTHER_ID = 'user-other';
const FREE_ID = 'user-free';
const OWN_SUB = 'sub-owner';
const OTHER_SUB = 'sub-other';

const subscriptionsByUser: Record<string, { id: string }> = {
  [OWNER_ID]: { id: OWN_SUB },
  [OTHER_ID]: { id: OTHER_SUB },
};

const requireAuth = mock(async (..._args: unknown[]): Promise<unknown> => ({ dbUser: { id: OWNER_ID } }));
const getSubscriptionByUserIdData = mock(async (userId: string): Promise<unknown> => subscriptionsByUser[userId] ?? null);
const getPaymentsBySubscriptionData = mock(async (..._args: unknown[]) => ({
  data: [],
  total: 0,
  page: 1,
  pageSize: 10,
  totalPages: 0,
}));
const getSubscriptionStatus = mock(async (id: string): Promise<unknown> =>
  id === OWN_SUB || id === OTHER_SUB ? { planType: 'PRO', status: 'AUTHORIZED' } : null,
);

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));
mock.module('@/features/billing/data/getSubscriptionByUserId.data', () => ({ getSubscriptionByUserIdData }));
mock.module('@/features/billing/data/getPaymentsBySubscription.data', () => ({ getPaymentsBySubscriptionData }));
mock.module('@/features/billing/services/get-subscription-status.service', () => ({ getSubscriptionStatus }));

const { getBillingHistoryAction } = await import('@/features/billing/actions/get-billing-history.action');
const { getSubscriptionStatusAction } = await import('@/features/billing/actions/get-subscription-status.action');

const loginAs = (id: string) => requireAuth.mockImplementation(async () => ({ dbUser: { id } }));
const noSession = () =>
  requireAuth.mockImplementation(async () => {
    throw new Error(NOT_AUTHENTICATED);
  });

beforeEach(() => {
  for (const fn of [requireAuth, getSubscriptionByUserIdData, getPaymentsBySubscriptionData, getSubscriptionStatus]) {
    fn.mockClear();
  }
  loginAs(OWNER_ID);
});

describe('getBillingHistoryAction', () => {
  it('no session: NOT_AUTHENTICATED and nothing is read', async () => {
    noSession();

    const res = await getBillingHistoryAction(OWN_SUB);

    expect(res.hasError).toBe(true);
    expect(res.message).toBe(NOT_AUTHENTICATED);
    expect(getSubscriptionByUserIdData).not.toHaveBeenCalled();
    expect(getPaymentsBySubscriptionData).not.toHaveBeenCalled();
  });

  it("someone else's subscription: SUBSCRIPTION_NOT_FOUND, same as a missing one, no payments read", async () => {
    const foreign = await getBillingHistoryAction(OTHER_SUB);
    const missing = await getBillingHistoryAction('sub-does-not-exist');

    expect(foreign.hasError).toBe(true);
    expect(foreign.message).toBe(SUBSCRIPTION_NOT_FOUND);
    expect(missing.message).toBe(SUBSCRIPTION_NOT_FOUND);
    expect(foreign.payload).toBeFalsy();
    expect(getPaymentsBySubscriptionData).not.toHaveBeenCalled();
  });

  it('user without subscription (FREE): SUBSCRIPTION_NOT_FOUND', async () => {
    loginAs(FREE_ID);

    const res = await getBillingHistoryAction(OWN_SUB);

    expect(res.hasError).toBe(true);
    expect(res.message).toBe(SUBSCRIPTION_NOT_FOUND);
    expect(getPaymentsBySubscriptionData).not.toHaveBeenCalled();
  });

  it('own subscription: returns the paginated payments and looks up by the session user', async () => {
    const res = await getBillingHistoryAction(OWN_SUB, { page: 1, pageSize: 10 });

    expect(res.hasError).toBe(false);
    expect(res.payload).toHaveProperty('totalPages');
    expect(getSubscriptionByUserIdData).toHaveBeenCalledWith(OWNER_ID);
    expect(getPaymentsBySubscriptionData).toHaveBeenCalledTimes(1);
  });
});

describe('getSubscriptionStatusAction', () => {
  it('no session: NOT_AUTHENTICATED and nothing is read', async () => {
    noSession();

    const res = await getSubscriptionStatusAction(OWN_SUB);

    expect(res.hasError).toBe(true);
    expect(res.message).toBe(NOT_AUTHENTICATED);
    expect(getSubscriptionByUserIdData).not.toHaveBeenCalled();
    expect(getSubscriptionStatus).not.toHaveBeenCalled();
  });

  it("someone else's subscription: SUBSCRIPTION_NOT_FOUND, same as a missing one, service not called", async () => {
    const foreign = await getSubscriptionStatusAction(OTHER_SUB);
    const missing = await getSubscriptionStatusAction('sub-does-not-exist');

    expect(foreign.hasError).toBe(true);
    expect(foreign.message).toBe(SUBSCRIPTION_NOT_FOUND);
    expect(missing.message).toBe(SUBSCRIPTION_NOT_FOUND);
    expect(foreign.payload).toBeFalsy();
    expect(getSubscriptionStatus).not.toHaveBeenCalled();
  });

  it('user without subscription (FREE): SUBSCRIPTION_NOT_FOUND', async () => {
    loginAs(FREE_ID);

    const res = await getSubscriptionStatusAction(OWN_SUB);

    expect(res.hasError).toBe(true);
    expect(res.message).toBe(SUBSCRIPTION_NOT_FOUND);
  });

  it('own subscription: returns the status', async () => {
    const res = await getSubscriptionStatusAction(OWN_SUB);

    expect(res.hasError).toBe(false);
    expect(res.payload).toMatchObject({ planType: 'PRO', status: 'AUTHORIZED' });
    expect(getSubscriptionStatus).toHaveBeenCalledWith(OWN_SUB);
  });

  it('empty subscription id: validation error before touching the data', async () => {
    const res = await getSubscriptionStatusAction('');

    expect(res.hasError).toBe(true);
    expect(getSubscriptionByUserIdData).not.toHaveBeenCalled();
  });
});

describe('billing actions barrel', () => {
  it('no longer exports logPlanChangeAction, still exports the read actions', async () => {
    const barrel = await import('@/features/billing/actions/index');

    expect('logPlanChangeAction' in barrel).toBe(false);
    expect(typeof barrel.getBillingHistoryAction).toBe('function');
    expect(typeof barrel.getSubscriptionStatusAction).toBe('function');
  });
});
