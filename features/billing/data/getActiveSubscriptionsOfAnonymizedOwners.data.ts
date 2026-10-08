import { prisma } from '@/lib/prisma';

/**
 * Get Active Subscriptions Of Anonymized Owners Data
 *
 * Finds every subscription with a live MercadoPago preapproval
 * (AUTHORIZED or PAUSED) whose owner's account has already been
 * anonymized — the 30-day account-deletion grace period has lapsed.
 * There's no owner left to cancel the subscription from /profile/billing,
 * so it must be cancelled on their behalf. See cancelAnonymizedSubscriptionsService.
 */
export async function getActiveSubscriptionsOfAnonymizedOwnersData() {
  return prisma.subscription.findMany({
    where: {
      status: { in: ['AUTHORIZED', 'PAUSED'] },
      mercadopagoPreapprovalId: { not: null },
      user: { isAnonymized: true },
    },
    select: { id: true, userId: true, mercadopagoPreapprovalId: true, accountType: true },
  });
}
