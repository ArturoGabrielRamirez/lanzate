'use server';

import { getLocale } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { BILLING_ERROR_MESSAGES, BILLING_SUCCESS_MESSAGES } from '@/features/billing/constants';
import { createSubscriptionCheckout } from '@/features/billing/services/create-subscription-checkout.service';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { isPaidPlan, type PaidPlan } from '@/features/subscriptions/config';

/**
 * Create Subscription Checkout Server Action
 *
 * Creates a MercadoPago PreApproval (subscription) and returns the checkout URL
 * where the user will be redirected to complete payment.
 *
 * Flow:
 * 1. Validate target plan is valid (PRO or ENTERPRISE)
 * 2. Get current authenticated user from Supabase
 * 3. Obtain current locale for the back_url
 * 4. Call service to create MercadoPago PreApproval and persist preapprovalId + pendingAccountType
 * 5. Return checkout URL
 *
 * @param targetPlan - The plan to upgrade to (PRO or ENTERPRISE)
 * @returns ServerResponse with the MercadoPago checkout URL
 *
 * @example
 * ```tsx
 * const result = await createSubscriptionCheckoutAction('PRO');
 * if (!result.hasError && result.payload) {
 *   window.location.href = result.payload; // Redirect to MercadoPago
 * }
 * ```
 */
export async function createSubscriptionCheckoutAction(
  targetPlan: PaidPlan
): Promise<ServerResponse<string>> {
  return actionWrapper(async () => {
    if (!isPaidPlan(targetPlan)) {
      throw new Error(BILLING_ERROR_MESSAGES.PLAN_INVALID);
    }

    const { authUser: user, dbUser } = await requireAuth(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED);

    if (!user.email) {
      throw new Error(BILLING_ERROR_MESSAGES.NOT_AUTHENTICATED);
    }

    const locale = await getLocale();

    const checkoutUrl = await createSubscriptionCheckout(targetPlan, user.email, dbUser.id, locale);

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.SUBSCRIPTION_CHECKOUT,
      entityType: ENTITY_TYPES.SUBSCRIPTION,
      entityId: 'CHECKOUT',
      detail: { key: 'subscriptionCheckout', params: { plan: String(targetPlan) } },
      metadata: { targetPlan },
    });

    return formatSuccess(BILLING_SUCCESS_MESSAGES.CHECKOUT_CREATED, checkoutUrl);
  });
}
