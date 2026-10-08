import { prisma } from '@/lib/prisma';

import type { EmailChangeRequest } from '@prisma/client';


/**
 * Update Email Change Request Data Function
 *
 * Pure data-layer function that partially updates an EmailChangeRequest record.
 * Used to mark requests as completed or cancelled.
 *
 * @param id - The EmailChangeRequest ID to update
 * @param data - Partial fields to update (completed, completedAt, cancelledAt)
 * @returns The updated EmailChangeRequest record
 *
 * @example
 * // Mark as completed
 * await updateEmailChangeRequestData('cuid123', {
 *   completed: true,
 *   completedAt: new Date(),
 * });
 *
 * // Mark as cancelled
 * await updateEmailChangeRequestData('cuid123', {
 *   cancelledAt: new Date(),
 * });
 */
export async function updateEmailChangeRequestData(
  id: string,
  data: Partial<Pick<EmailChangeRequest, 'completed' | 'completedAt' | 'cancelledAt' | 'oldEmailConfirmed' | 'oldEmailConfirmedAt' | 'newEmailConfirmed' | 'newEmailConfirmedAt'>>
) {
  return await prisma.emailChangeRequest.update({
    where: { id },
    data,
  });
}
