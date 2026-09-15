/**
 * Update Username Data Function
 *
 * Updates the username field on a User record.
 * The caller (service layer) must validate uniqueness before calling this.
 *
 * @param userId   - Database ID of the user to update
 * @param username - The new username to set (already validated and unique)
 *
 * @throws Prisma P2002 if the username is already taken (race condition guard)
 */

import { prisma } from '@/features/core';

export async function updateUsernameData(userId: string, username: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { username },
    select: { id: true },
  });
}
