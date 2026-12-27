/**
 * Get Public Activity Sources Data Function
 *
 * Reads, for one user, only the things a profile visitor may see, straight from the tables
 * that own them (never from the audit log, which also holds logins, deletions, cash moves...):
 * - approved product reviews they wrote
 * - stores they opened (and that are still open)
 * - completed purchases they made: online orders of their account, and POS sales that name
 *   their email as the customer (the POS order's `userId` is the cashier, never the buyer)
 * - accepted follows they started, towards accounts that still exist
 *
 * Each source returns at most `take` rows, newest first; the service merges them by date.
 *
 * @param input.userId - Database ID of the profile
 * @param input.email  - Email of the profile (matches POS customers, case-insensitive)
 * @param input.take   - Rows per source
 */

import { prisma } from '@/features/core';
import type { PublicActivitySources } from '@/features/user-profile/types';

export async function getPublicActivitySourcesData(input: {
  userId: string;
  email: string;
  take: number;
}): Promise<PublicActivitySources> {
  const { userId, email, take } = input;
  const openStore = { deletedAt: null, isEnabled: true };

  const [reviews, stores, purchases, follows] = await Promise.all([
    prisma.productReview.findMany({
      where: { userId, status: 'APPROVED', product: { store: openStore } },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        rating: true,
        createdAt: true,
        product: {
          select: { name: true, slug: true, urlSlug: true, store: { select: { name: true, subdomain: true } } },
        },
      },
    }),
    prisma.store.findMany({
      where: { ownerId: userId, ...openStore },
      orderBy: { createdAt: 'desc' },
      take,
      select: { id: true, name: true, subdomain: true, createdAt: true },
    }),
    prisma.order.findMany({
      where: {
        lifecycleStatus: 'COMPLETED',
        store: openStore,
        OR: [
          { channel: 'STOREFRONT', userId },
          { channel: 'POS', customerEmail: { equals: email, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        createdAt: true,
        completedAt: true,
        store: { select: { name: true, subdomain: true } },
      },
    }),
    prisma.userFollow.findMany({
      where: { followerId: userId, status: 'ACCEPTED', following: { isAnonymized: false } },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        createdAt: true,
        following: { select: { username: true, displayName: true, avatarUrl: true } },
      },
    }),
  ]);

  return { reviews, stores, purchases, follows };
}
