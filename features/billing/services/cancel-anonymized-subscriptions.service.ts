/**
 * Cancel Anonymized Subscriptions Service
 *
 * Cancels the MercadoPago preapproval for every subscription whose owner's
 * account has been anonymized — the 30-day account-deletion grace period
 * has lapsed, so there's no owner left to cancel it from /profile/billing.
 * Without this, MercadoPago keeps charging the anonymized, locked-out account.
 *
 * Mirrors forceCloseAbandonedStoresService: one failure (MercadoPago already
 * cancelled it, API down, etc.) must not block the rest of the batch.
 *
 * Called only by the /api/billing/cancel-anonymized-subscriptions cron
 * endpoint — never directly by a user-facing action.
 */

import { AccountType } from '@prisma/client';

import { createPlanChangeLogData } from '@/features/billing/data/createPlanChangeLog.data';
import { getActiveSubscriptionsOfAnonymizedOwnersData } from '@/features/billing/data/getActiveSubscriptionsOfAnonymizedOwners.data';
import { updateSubscriptionMercadopagoData } from '@/features/billing/data/updateSubscriptionMercadopago.data';
import { cancelMercadoPagoPreapproval } from '@/features/billing/utils/cancelMercadoPagoPreapproval';


export interface CancelAnonymizedSubscriptionsResult {
  cancelledCount: number;
  cancelledSubscriptionIds: string[];
  failedSubscriptionIds: string[];
}

export async function cancelAnonymizedSubscriptionsService(): Promise<CancelAnonymizedSubscriptionsResult> {
  const candidates = await getActiveSubscriptionsOfAnonymizedOwnersData();

  const cancelledSubscriptionIds: string[] = [];
  const failedSubscriptionIds: string[] = [];

  for (const subscription of candidates) {
    // mercadopagoPreapprovalId is non-null by the data query's filter.
    const preapprovalId = subscription.mercadopagoPreapprovalId as string;

    try {
      await cancelMercadoPagoPreapproval(preapprovalId);

      // Revert accountType to FREE on cancellation — otherwise
      // resolveSellerCheckoutCredentialsService keeps charging the old
      // paid-plan commission rate forever for an owner who's gone for good
      // (docs/account-store-branch-lifecycle.md §7, #48).
      const previousPlan = subscription.accountType;

      await updateSubscriptionMercadopagoData(subscription.id, {
        mercadopagoPreapprovalId: preapprovalId,
        status: 'CANCELLED',
        nextBillingDate: undefined,
        accountType: AccountType.FREE,
        pendingAccountType: null,
      });

      if (previousPlan !== AccountType.FREE) {
        await createPlanChangeLogData({
          subscriptionId: subscription.id,
          previousPlan,
          newPlan: AccountType.FREE,
          initiatorType: 'SYSTEM',
          initiatorId: null,
        });
      }

      cancelledSubscriptionIds.push(subscription.id);
    } catch (error) {
      failedSubscriptionIds.push(subscription.id);
      console.error(
        `[cancelAnonymizedSubscriptionsService] Failed to cancel subscription ${subscription.id} (preapproval ${preapprovalId}):`,
        error
      );
    }
  }

  return {
    cancelledCount: cancelledSubscriptionIds.length,
    cancelledSubscriptionIds,
    failedSubscriptionIds,
  };
}
