'use server';

import { requireAuth } from '@/features/auth/utils';
import { BILLING_ERROR_MESSAGES, BILLING_SUCCESS_MESSAGES } from '@/features/billing/constants';
import { getPaymentsBySubscriptionData, getSubscriptionByUserIdData } from '@/features/billing/data';
import {
  paymentFiltersSchema,
  subscriptionIdSchema,
} from '@/features/billing/schemas/billing.schema';
import type { PaymentFilters, PaginatedPayments } from '@/features/billing/types/billing';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Get Billing History Server Action
 *
 * Fetches paginated payment history for a subscription with optional filters.
 * This action validates input, calls the data layer, and returns a consistent
 * ServerResponse format.
 *
 * Flow:
 * 1. Require a session
 * 2. Validate subscriptionId with Yup schema and check it is the session user's subscription
 * 3. Validate filters with paymentFiltersSchema
 * 4. Call data layer for paginated payments
 * 5. Return ServerResponse with PaginatedPayments
 *
 * @param subscriptionId - The subscription ID to fetch payments for
 * @param filters - Optional filters for pagination, status, and date range
 * @returns ServerResponse with paginated payments data
 *
 * @example
 * ```tsx
 * const result = await getBillingHistoryAction(subscriptionId, {
 *   page: 1,
 *   pageSize: 10,
 *   status: 'APPROVED',
 * });
 *
 * if (!result.hasError && result.payload) {
 *   console.log('Payments:', result.payload.data);
 *   console.log('Total:', result.payload.total);
 * }
 * ```
 */
export async function getBillingHistoryAction(
  subscriptionId: string,
  filters?: PaymentFilters
): Promise<ServerResponse<PaginatedPayments>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validatedSubscriptionId = await subscriptionIdSchema.validate(subscriptionId);

    // Only the session user's own subscription can be read
    const ownSubscription = await getSubscriptionByUserIdData(dbUser.id);
    if (!ownSubscription || ownSubscription.id !== validatedSubscriptionId) {
      throw new Error(BILLING_ERROR_MESSAGES.SUBSCRIPTION_NOT_FOUND);
    }

    const validatedFilters = await paymentFiltersSchema.validate(filters ?? {});

    const normalizedFilters: PaymentFilters = {
      page: validatedFilters.page,
      pageSize: validatedFilters.pageSize,
      status: validatedFilters.status ?? undefined,
      dateFrom: validatedFilters.dateFrom ?? undefined,
      dateTo: validatedFilters.dateTo ?? undefined,
    };

    const paginatedPayments = await getPaymentsBySubscriptionData(
      validatedSubscriptionId,
      normalizedFilters
    );

    return formatSuccess(BILLING_SUCCESS_MESSAGES.BILLING_HISTORY_FETCHED, paginatedPayments);
  });
}
