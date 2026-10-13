import type { AccountType } from '@prisma/client';

/**
 * Marketplace commission rate charged on top of every split-payment order,
 * expressed as a fraction of the order total (0.02 = 2%). Sent to
 * MercadoPago as `marketplace_fee` (an absolute amount, computed from this
 * rate at preference-creation time) when the seller's own connected account
 * collects the payment.
 *
 * Model: FREE plans pay 2% to Lanzate (on top of MP's own ~3-5% arancel,
 * totalling ~5-7%). PRO and ENTERPRISE already pay a monthly subscription,
 * so Lanzate charges 0% — they only bear MP's own processing fee.
 */
export const MARKETPLACE_COMMISSION_BY_PLAN: Record<AccountType, number> = {
  FREE: 0.02,
  PRO: 0,
  ENTERPRISE: 0,
};
