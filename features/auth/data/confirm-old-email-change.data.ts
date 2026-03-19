import { prisma } from '@/lib/prisma';

/**
 * Find an EmailChangeRequest that is awaiting old-email confirmation.
 * Used by the unauthenticated /api/email-change-confirm endpoint.
 */
export async function findAwaitingOldEmailConfirmData(requestId: string) {
  return await prisma.emailChangeRequest.findFirst({
    where: {
      id: requestId,
      completed: false,
      cancelledAt: null,
      oldEmailConfirmed: false,
    },
  });
}

/**
 * Mark the old email as confirmed for an EmailChangeRequest.
 * Used by the unauthenticated /api/email-change-confirm endpoint.
 */
export async function markOldEmailConfirmedByRequestIdData(requestId: string) {
  return await prisma.emailChangeRequest.update({
    where: { id: requestId },
    data: {
      oldEmailConfirmed: true,
      oldEmailConfirmedAt: new Date(),
    },
  });
}
