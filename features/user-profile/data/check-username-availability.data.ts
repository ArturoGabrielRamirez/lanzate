/**
 * Check Username Availability Data Function
 *
 * Returns true when the given username is not already taken by another user.
 * The `excludeUserId` parameter allows the current user's own username to be
 * treated as available (needed for the profile settings form where a user
 * re-submits without changing their username).
 *
 * @param username      - The username to check
 * @param excludeUserId - Database ID of the user whose own username should be excluded from the check
 * @returns true if the username is free, false if taken by another user
 */

import { prisma } from '@/features/core';

export async function checkUsernameAvailabilityData(
  username: string,
  excludeUserId: string,
): Promise<boolean> {
  const existing = await prisma.user.findFirst({
    where: {
      username,
      id: { not: excludeUserId },
    },
    select: { id: true },
  });

  return existing === null;
}
