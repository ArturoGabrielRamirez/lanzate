/**
 * List fetchers (sale events, orders, activity log): errors versus Next control-flow errors
 *
 * `actionWrapper` rethrows `NEXT_REDIRECT` (an expired session), so the fetchers' `catch` must let
 * it through (`unstable_rethrow`) instead of showing an ErrorState. A plain Error still ends in
 * the ErrorState.
 */

import { describe, expect, it, mock } from 'bun:test';

import { ErrorState } from '@/features/global/components/error-state/error-state';

let nextError: unknown = new Error('boom');

mock.module('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
  getLocale: async () => 'es',
}));
mock.module('@/features/sale-events/utils/load-sale-events-page', () => ({
  loadSaleEventsPage: async () => {
    throw nextError;
  },
}));
mock.module('@/features/sales/utils/load-orders-page', () => ({
  loadOrdersPage: async () => {
    throw nextError;
  },
}));
mock.module('@/features/activity-log/utils/load-activity-log-page', () => ({
  loadActivityLogPage: async () => {
    throw nextError;
  },
}));

const { SaleEventListFetcher } = await import('@/features/sale-events/components/sale-event-list-fetcher');
const { OrderListFetcher } = await import('@/features/sales/components/order-list-fetcher');
const { ActivityLogFetcher } = await import('@/features/activity-log/components/activity-log-fetcher');

function redirectError() {
  const error = new Error('NEXT_REDIRECT') as Error & { digest: string };
  error.digest = 'NEXT_REDIRECT;replace;/es/login;307;';
  return error;
}

const fetchers = {
  SaleEventListFetcher: () => SaleEventListFetcher({ storeId: 's1', subdomain: 'shop', searchParams: {} } as never),
  OrderListFetcher: () => OrderListFetcher({ storeId: 's1', subdomain: 'shop', searchParams: {} } as never),
  ActivityLogFetcher: () => ActivityLogFetcher({ storeId: 's1', subdomain: 'shop', searchParams: {} } as never),
};

describe.each(Object.entries(fetchers))('%s', (_name, run) => {
  it('shows the ErrorState on a plain error', async () => {
    nextError = new Error('boom');

    const element = (await run()) as { type: unknown };

    expect(element.type).toBe(ErrorState);
  });

  it('lets NEXT_REDIRECT through instead of swallowing it', async () => {
    nextError = redirectError();

    await expect(run()).rejects.toBe(nextError);
  });
});
