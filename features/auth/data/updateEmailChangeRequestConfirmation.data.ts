import { prisma } from '@/lib/prisma';

/**
 * Mark Old Email Confirmed Data Function
 *
 * Sets oldEmailConfirmed=true and oldEmailConfirmedAt=now on an EmailChangeRequest.
 * Called after the user clicks the confirmation link from their old email address.
 *
 * @param requestId - The EmailChangeRequest ID to update
 * @returns The updated EmailChangeRequest record
 *
 * @example
 * await markOldEmailConfirmed('cuid123');
 */
export async function markOldEmailConfirmed(requestId: string) {
  return await prisma.emailChangeRequest.update({
    where: { id: requestId },
    data: {
      oldEmailConfirmed: true,
      oldEmailConfirmedAt: new Date(),
    },
  });
}

/**
 * Mark New Email Confirmed Data Function
 *
 * Sets newEmailConfirmed=true, newEmailConfirmedAt=now, completed=true, and
 * completedAt=now on an EmailChangeRequest.
 * Called after the user clicks the confirmation link from their new email address,
 * which completes the dual-confirmation flow.
 *
 * @param requestId - The EmailChangeRequest ID to update
 * @returns The updated EmailChangeRequest record
 *
 * @example
 * await markNewEmailConfirmed('cuid123');
 */
export async function markNewEmailConfirmed(requestId: string) {
  return await prisma.emailChangeRequest.update({
    where: { id: requestId },
    data: {
      newEmailConfirmed: true,
      newEmailConfirmedAt: new Date(),
      completed: true,
      completedAt: new Date(),
    },
  });
}
