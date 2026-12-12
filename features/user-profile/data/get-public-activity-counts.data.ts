/**
 * Get Public Activity Counts Data Function
 *
 * How many of each thing the public activity feed shows a user has: approved reviews, stores they opened
 * (and that are still open), completed purchases — with the same filters as getPublicActivitySourcesData, so
 * the summary on the profile never promises something the feed would not list. Counts only; nothing about
 * what they are.
 *
 * @param input.userId - Database ID of the profile
 * @param input.email  - Email of the profile (matches POS customers, case-insensitive)
 */

import { prisma } from '@/features/core';

export async function getPublicActivityCountsData(input: { userId: string; email: string }) {
  const { userId, email } = input;
  const openStore = { deletedAt: null, isEnabled: true };

  const [reviews, stores, purchases] = await Promise.all([
    prisma.productReview.count({ where: { userId, status: 'APPROVED', product: { store: openStore } } }),
    prisma.store.count({ where: { ownerId: userId, ...openStore } }),
    prisma.order.count({
      where: {
        lifecycleStatus: 'COMPLETED',
        store: openStore,
        OR: [
          { channel: 'STOREFRONT', userId },
          { channel: 'POS', customerEmail: { equals: email, mode: 'insensitive' } },
        ],
      },
    }),
  ]);

  return { reviews, stores, purchases };
}
