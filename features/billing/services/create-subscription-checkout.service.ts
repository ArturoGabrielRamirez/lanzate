/**
 * Create Subscription Checkout Service
 *
 * Business logic for creating a MercadoPago PreApproval (subscription) checkout.
 * Returns the init_point URL where the user will be redirected to complete payment.
 *
 * After PreApproval creation this service immediately upserts the user's Subscription
 * record with the new `mercadopagoPreapprovalId` and sets `pendingAccountType` to the
 * target plan so the webhook handler can promote `accountType` once payment is confirmed.
 *
 * @param targetPlan - The plan to upgrade to (PRO or ENTERPRISE)
 * @param userEmail - The user's email for the subscription
 * @param userId - The user's database ID (used to upsert the Subscription record)
 * @param locale - Current locale string (e.g. "es") used to build the back_url
 * @returns The MercadoPago checkout URL (init_point)
 */

import { PreApproval } from 'mercadopago';

import { BILLING_ERROR_MESSAGES } from '@/features/billing/constants';
import { getMercadoPagoConfig } from '@/features/billing/utils/mercadopagoConfig';
import {
  getPlanPrice,
  getPlanCurrency,
  getPlanBillingFrequency,
  type PaidPlan,
} from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

/**
 * Creates a MercadoPago PreApproval subscription, persists the preapproval ID and
 * pending plan to the Subscription record, then returns the checkout URL.
 *
 * @param targetPlan - The plan to upgrade to (PRO or ENTERPRISE)
 * @param userEmail - The user's email for the subscription
 * @param userId - The user's database ID
 * @param locale - Current locale string used to build the back_url
 * @returns The MercadoPago checkout URL (init_point)
 * @throws Error if payment link generation fails
 */
export async function createSubscriptionCheckout(
  targetPlan: PaidPlan,
  userEmail: string,
  userId: string,
  locale: string
): Promise<string> {
  const mercadopagoConfig = getMercadoPagoConfig();
  const preApproval = new PreApproval(mercadopagoConfig);

  const planPrice = getPlanPrice(targetPlan);
  const planCurrency = getPlanCurrency(targetPlan);
  const planFrequency = getPlanBillingFrequency(targetPlan);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';

  const subscription = await preApproval.create({
    body: {
      back_url: `${appUrl}/${locale}/profile/billing`,
      reason: `Lanzate ${targetPlan}`,
      auto_recurring: {
        frequency: planFrequency,
        frequency_type: 'months',
        transaction_amount: planPrice,
        currency_id: planCurrency,
      },
      payer_email: process.env.MP_PAYER_EMAIL_OVERRIDE ?? userEmail,
      status: 'pending',
      external_reference: userEmail,
    },
  });

  if (!subscription.init_point) {
    throw new Error(BILLING_ERROR_MESSAGES.GENERIC_ERROR);
  }

  const newPreapprovalId = subscription.id ?? '';

  // Persist the preapproval ID and pending plan so the webhook handler can promote
  // accountType once MercadoPago confirms payment (AUTHORIZED status).
  await prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      accountType: 'FREE',
      mercadopagoPreapprovalId: newPreapprovalId,
      pendingAccountType: targetPlan,
    },
    update: {
      mercadopagoPreapprovalId: newPreapprovalId,
      pendingAccountType: targetPlan,
    },
  });

  return subscription.init_point;
}
