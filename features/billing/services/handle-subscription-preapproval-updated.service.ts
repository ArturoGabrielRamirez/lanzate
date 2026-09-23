/**
 * Handle Subscription Preapproval Updated Service
 *
 * Updates subscription status when it changes in MercadoPago.
 * Handles: authorized, cancelled, paused statuses.
 * Fetches preapproval data from MercadoPago API if not provided via options.
 *
 * When the new status is AUTHORIZED and `pendingAccountType` is set on the
 * subscription record, this service promotes `pendingAccountType → accountType`,
 * clears `pendingAccountType`, and writes a PlanChangeLog entry.
 *
 * @param preapprovalId - The MercadoPago preapproval ID
 * @param options - Optional dependencies for testing (allows injecting mock data)
 *
 * @example
 * // Production usage (fetches from API):
 * await handleSubscriptionPreapprovalUpdated('mp-preapproval-123');
 *
 * // Testing usage (uses injected data):
 * await handleSubscriptionPreapprovalUpdated('mp-preapproval-123', {
 *   preapprovalData: { id: 'mp-preapproval-123', status: 'authorized', ... }
 * });
 */

import {
  getSubscriptionByMercadopagoIdData,
  updateSubscriptionMercadopagoData,
  createPlanChangeLogData,
} from '@/features/billing/data';
import type { HandleSubscriptionPreapprovalUpdatedOptions } from '@/features/billing/types/billing';
import {
  getMercadoPagoPreapproval,
  mapMercadoPagoSubscriptionStatus,
} from '@/features/billing/utils';

export async function handleSubscriptionPreapprovalUpdated(
  preapprovalId: string,
  options: HandleSubscriptionPreapprovalUpdatedOptions = {}
): Promise<void> {
  // Use injected data for testing, or fetch from MercadoPago API
  const preapprovalData =
    options.preapprovalData ?? (await getMercadoPagoPreapproval(preapprovalId));

  // Find the subscription by MercadoPago preapproval ID
  const subscription = await getSubscriptionByMercadopagoIdData(preapprovalId);
  if (!subscription) {
    console.log(
      `[Webhook] subscription_preapproval.updated: Subscription not found for preapproval ${preapprovalId}`
    );
    return;
  }

  // Map the status
  const newStatus = mapMercadoPagoSubscriptionStatus(preapprovalData.status);

  // Build the base update payload
  const baseUpdateData = {
    mercadopagoPreapprovalId: preapprovalId,
    status: newStatus,
    nextBillingDate: preapprovalData.next_payment_date
      ? new Date(preapprovalData.next_payment_date)
      : undefined,
  };

  // When AUTHORIZED, attempt to promote pendingAccountType → accountType
  if (newStatus === 'AUTHORIZED') {
    if (!subscription.pendingAccountType) {
      // Log a warning and skip promotion — do not throw, webhook must still return 200
      console.warn(
        `[Webhook] subscription_preapproval.updated: AUTHORIZED received for subscription ${subscription.id} but pendingAccountType is null — skipping plan promotion`
      );

      await updateSubscriptionMercadopagoData(subscription.id, baseUpdateData);
    } else {
      const previousPlan = subscription.accountType;
      const newPlan = subscription.pendingAccountType;

      // Promote the plan and clear the pending field
      await updateSubscriptionMercadopagoData(subscription.id, {
        ...baseUpdateData,
        accountType: newPlan,
        pendingAccountType: null,
      });

      // Record the plan promotion
      await createPlanChangeLogData({
        subscriptionId: subscription.id,
        previousPlan,
        newPlan,
        initiatorType: 'SYSTEM',
        initiatorId: null,
      });

      console.log(
        `[Webhook] subscription_preapproval.updated: Promoted subscription ${subscription.id} from ${previousPlan} to ${newPlan}`
      );
    }
  } else {
    await updateSubscriptionMercadopagoData(subscription.id, baseUpdateData);
  }

  console.log(
    `[Webhook] subscription_preapproval.updated: Updated subscription ${subscription.id} to status ${newStatus}`
  );
}
