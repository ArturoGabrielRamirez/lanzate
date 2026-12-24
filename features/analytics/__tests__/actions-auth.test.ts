/**
 * Analytics actions: session and can_view_reports
 *
 * Stage 6 of restrict-unauthenticated-actions. Covers the 4 analytics actions: no session,
 * stranger (foreign store), employee without can_view_reports, employee with it, owner.
 * The session and the data layer are mocked; the real requireStoreAccessForAction runs on top
 * of a mocked access-context lookup, so the permission rules themselves are exercised.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const NOT_AUTHENTICATED = 'auth.errors.notAuthenticated';
const STORE_NOT_FOUND = 'errors.store.notFound';
const STORE_NO_PERMISSION = 'errors.store.noPermission';
const STORE_CLOSED = 'errors.store.closed';

const STORE_ID = 'store-1';

type Role = 'owner' | 'employee-with' | 'employee-without' | 'stranger';
const roles: Record<string, Role> = {
  'u-owner': 'owner',
  'u-with': 'employee-with',
  'u-without': 'employee-without',
  'u-stranger': 'stranger',
};
let storeClosed = false;

const requireAuth = mock(async (..._args: unknown[]): Promise<unknown> => ({ dbUser: { id: 'u-owner' } }));
const getStoreAccessContextByIdData = mock(async (storeId: string, userId: string): Promise<unknown> => {
  const role = roles[userId];
  if (storeId !== STORE_ID || !role || role === 'stranger') return null;
  return {
    isOwner: role === 'owner',
    permissions: { can_view_reports: role === 'employee-with' },
    store: { id: storeId, isEnabled: true, deletedAt: storeClosed ? new Date() : null },
  };
});
const getAnalyticsKpisData = mock(async (..._a: unknown[]) => ({ current: { revenue: 1 }, prior: { revenue: 0 } }));
const getAnalyticsChartData = mock(async (..._a: unknown[]) => [{ bucket: 'x', revenue: 1 }]);
const getAnalyticsTopProductsData = mock(async (..._a: unknown[]) => [{ productId: 'p1' }]);
const getAnalyticsChannelBreakdownData = mock(async (..._a: unknown[]) => [{ channel: 'POS' }]);

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { requireAuth }));
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData,
  getStoreAccessContextData: mock(async () => null),
}));
mock.module('@/features/analytics/data/get-analytics-kpis.data', () => ({ getAnalyticsKpisData }));
mock.module('@/features/analytics/data/get-analytics-chart.data', () => ({ getAnalyticsChartData }));
mock.module('@/features/analytics/data/get-analytics-top-products.data', () => ({ getAnalyticsTopProductsData }));
mock.module('@/features/analytics/data/get-analytics-channel-breakdown.data', () => ({
  getAnalyticsChannelBreakdownData,
}));

const { getAnalyticsKpisAction } = await import('@/features/analytics/actions/get-analytics-kpis.action');
const { getAnalyticsChartAction } = await import('@/features/analytics/actions/get-analytics-chart.action');
const { getAnalyticsTopProductsAction } = await import(
  '@/features/analytics/actions/get-analytics-top-products.action'
);
const { getAnalyticsChannelBreakdownAction } = await import(
  '@/features/analytics/actions/get-analytics-channel-breakdown.action'
);

const cases = [
  { name: 'getAnalyticsKpisAction', run: getAnalyticsKpisAction, data: getAnalyticsKpisData },
  { name: 'getAnalyticsChartAction', run: getAnalyticsChartAction, data: getAnalyticsChartData },
  { name: 'getAnalyticsTopProductsAction', run: getAnalyticsTopProductsAction, data: getAnalyticsTopProductsData },
  {
    name: 'getAnalyticsChannelBreakdownAction',
    run: getAnalyticsChannelBreakdownAction,
    data: getAnalyticsChannelBreakdownData,
  },
];

const input = (storeId = STORE_ID) => ({ storeId, period: '30d' });
const loginAs = (id: string) => requireAuth.mockImplementation(async () => ({ dbUser: { id } }));

beforeEach(() => {
  for (const fn of [
    requireAuth,
    getStoreAccessContextByIdData,
    getAnalyticsKpisData,
    getAnalyticsChartData,
    getAnalyticsTopProductsData,
    getAnalyticsChannelBreakdownData,
  ]) {
    fn.mockClear();
  }
  storeClosed = false;
  loginAs('u-owner');
});

for (const { name, run, data } of cases) {
  describe(name, () => {
    it('no session: error and the data layer is not called', async () => {
      requireAuth.mockImplementation(async () => {
        throw new Error(NOT_AUTHENTICATED);
      });

      const res = await run(input());

      expect(res.hasError).toBe(true);
      expect(res.message).toBe(NOT_AUTHENTICATED);
      expect(getStoreAccessContextByIdData).not.toHaveBeenCalled();
      expect(data).not.toHaveBeenCalled();
    });

    it("someone else's store (not owner, not employee): not found and no data", async () => {
      loginAs('u-stranger');

      const res = await run(input());

      expect(res.hasError).toBe(true);
      expect(res.message).toBe(STORE_NOT_FOUND);
      expect(data).not.toHaveBeenCalled();
    });

    it('unknown store id: same not found as a foreign store', async () => {
      const res = await run(input('store-missing'));

      expect(res.hasError).toBe(true);
      expect(res.message).toBe(STORE_NOT_FOUND);
      expect(data).not.toHaveBeenCalled();
    });

    it('employee without can_view_reports: no permission and no data', async () => {
      loginAs('u-without');

      const res = await run(input());

      expect(res.hasError).toBe(true);
      expect(res.message).toBe(STORE_NO_PERMISSION);
      expect(data).not.toHaveBeenCalled();
    });

    it('employee with can_view_reports: gets data', async () => {
      loginAs('u-with');

      const res = await run(input());

      expect(res.hasError).toBe(false);
      expect(res.payload).toBeTruthy();
      expect(data).toHaveBeenCalledTimes(1);
      expect(getStoreAccessContextByIdData).toHaveBeenCalledWith(STORE_ID, 'u-with');
    });

    it('owner: gets data (no permission flag needed)', async () => {
      const res = await run(input());

      expect(res.hasError).toBe(false);
      expect(res.payload).toBeTruthy();
      expect(data).toHaveBeenCalledTimes(1);
    });

    it('closed store: rejected even for the owner, no data', async () => {
      storeClosed = true;

      const res = await run(input());

      expect(res.hasError).toBe(true);
      expect(res.message).toBe(STORE_CLOSED);
      expect(data).not.toHaveBeenCalled();
    });

    it('invalid input: validation error, access is not even checked', async () => {
      const res = await run({ storeId: STORE_ID, period: 'nope' });

      expect(res.hasError).toBe(true);
      expect(getStoreAccessContextByIdData).not.toHaveBeenCalled();
      expect(data).not.toHaveBeenCalled();
    });
  });
}
