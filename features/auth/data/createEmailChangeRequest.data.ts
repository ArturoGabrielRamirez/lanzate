import { prisma } from '@/lib/prisma';

/**
 * Create Email Change Request Data Function
 *
 * Pure data-layer function that inserts a new EmailChangeRequest record.
 * Does NOT contain business logic — only Prisma create call.
 *
 * @param params - Fields for the new email change request
 * @returns The created EmailChangeRequest record
 *
 * @example
 * const request = await createEmailChangeRequestData({
 *   userId: 'cuid123',
 *   oldEmail: 'old@example.com',
 *   newEmail: 'new@example.com',
 *   expiresAt: new Date(Date.now() + 60 * 60 * 1000),
 * });
 */
export async function createEmailChangeRequestData(params: {
  userId: string;
  oldEmail: string;
  newEmail: string;
  expiresAt: Date;
}) {
  return await prisma.emailChangeRequest.create({
    data: {
      userId: params.userId,
      oldEmail: params.oldEmail,
      newEmail: params.newEmail,
      expiresAt: params.expiresAt,
    },
  });
}
