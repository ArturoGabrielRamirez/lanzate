import type { AccountType } from '@prisma/client';

/**
 * Marketplace commission rate charged on top of every split-payment order,
 * expressed as a fraction of the order total (0.06 = 6%). Sent to
 * MercadoPago as `marketplace_fee` (an absolute amount, computed from this
 * rate at preference-creation time) when the seller's own connected account
 * collects the payment.
 *
 * PLACEHOLDER VALUES — not finalized with the business yet. Safe to tune
 * without touching any other file.
 */
export const MARKETPLACE_COMMISSION_BY_PLAN: Record<AccountType, number> = {
  FREE: 0.06,
  PRO: 0.04,
  ENTERPRISE: 0.025,
};
