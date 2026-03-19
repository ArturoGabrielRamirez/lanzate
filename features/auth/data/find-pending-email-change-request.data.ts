import { prisma } from '@/lib/prisma';

/**
 * Find any pending (non-completed, non-cancelled) EmailChangeRequest for a user,
 * regardless of whether it has expired. Used to detect and handle expired requests.
 */
export async function findPendingEmailChangeRequestData(userId: string) {
  return await prisma.emailChangeRequest.findFirst({
    where: {
      userId,
      completed: false,
      cancelledAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });
}
