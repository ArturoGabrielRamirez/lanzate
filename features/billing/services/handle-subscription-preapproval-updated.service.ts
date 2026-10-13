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

import { AccountType } from '@prisma/client';

import {
  getSubscriptionByMercadopagoIdData,
  updateSubscriptionMercadopagoData,
  createPlanChangeLogData,
} from '@/features/billing/data';
import { notifySubscriptionActivatedService } from '@/features/billing/services/notify-subscription-activated.service';
import type { HandleSubscriptionPreapprovalUpdatedOptions } from '@/features/billing/types/billing';
import {
  getMercadoPagoPreapproval,
  mapMercadoPagoSubscriptionStatus,
} from '@/features/billing/utils';
import { createAccountNotificationData } from '@/features/notifications/data/create-account-notification.data';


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

      const nextBillingDate = preapprovalData.next_payment_date
        ? new Date(preapprovalData.next_payment_date).toLocaleDateString('es-AR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
          })
        : undefined

      notifySubscriptionActivatedService({
        userId: subscription.userId,
        planName: String(newPlan),
        nextBillingDate,
      }).catch((e) =>
        console.error('[handleSubscriptionPreapprovalUpdated] Activation notification error:', e)
      )

      if (previousPlan !== AccountType.FREE) {
        createAccountNotificationData(subscription.userId, 'PLAN_CHANGED', { newPlan: String(newPlan) })
          .catch((e) => console.error('[handleSubscriptionPreapprovalUpdated] PLAN_CHANGED notification error:', e))
      }
    }
  } else if (newStatus === 'CANCELLED') {
    // Cancelling the subscription (MercadoPago-initiated, or the day-30
    // cron for an anonymized owner's account — see
    // cancelAnonymizedSubscriptionsService) must also revert accountType
    // back to FREE. Without this, resolveSellerCheckoutCredentialsService
    // keeps reading the old paid-plan commission rate forever, because it
    // only looks at accountType, never at status — a cancelled subscription
    // kept paying the discounted marketplace fee indefinitely
    // (docs/account-store-branch-lifecycle.md §7, #48). Deliberately does
    // NOT apply to PAUSED: a pause is meant to be temporary/resumable, so
    // the plan stays as-is until it's either reactivated or cancelled for
    // real. Also clears any pendingAccountType — an upgrade that was
    // waiting on this same preapproval no longer has anything to attach to.
    const previousPlan = subscription.accountType;

    await updateSubscriptionMercadopagoData(subscription.id, {
      ...baseUpdateData,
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

      createAccountNotificationData(subscription.userId, 'PLAN_CANCELLED')
        .catch((e) => console.error('[handleSubscriptionPreapprovalUpdated] PLAN_CANCELLED notification error:', e))
    }
  } else {
    await updateSubscriptionMercadopagoData(subscription.id, baseUpdateData);
  }

  console.log(
    `[Webhook] subscription_preapproval.updated: Updated subscription ${subscription.id} to status ${newStatus}`
  );
}
