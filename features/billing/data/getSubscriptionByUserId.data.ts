/**
 * Get Subscription By User Id Data Function
 *
 * Pure database operation to retrieve a subscription by user id.
 * Does NOT contain business logic - only database interaction.
 *
 * @param userId - The user's internal database id
 * @returns The subscription record or null if not found
 *
 * @example
 * const subscription = await getSubscriptionByUserIdData(store.ownerId);
 */

import { prisma } from '@/lib/prisma';

import type { Subscription } from '@prisma/client';

export async function getSubscriptionByUserIdData(
  userId: string
): Promise<Subscription | null> {
  return prisma.subscription.findUnique({ where: { userId } });
}
