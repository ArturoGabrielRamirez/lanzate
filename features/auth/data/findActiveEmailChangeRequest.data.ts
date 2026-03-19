import { prisma } from '@/lib/prisma';

/**
 * Find Active Email Change Request Data Function
 *
 * Pure data-layer function that finds a non-completed, non-cancelled,
 * non-expired EmailChangeRequest for the given user.
 *
 * @param userId - The database user ID to search for
 * @returns The active EmailChangeRequest or null if none found
 *
 * @example
 * const request = await findActiveEmailChangeRequestData('cuid123');
 * if (request) {
 *   // There is a pending email change
 * }
 */
export async function findActiveEmailChangeRequestData(userId: string) {
  return await prisma.emailChangeRequest.findFirst({
    where: {
      userId,
      completed: false,
      cancelledAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });
}
