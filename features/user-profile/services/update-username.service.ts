/**
 * Update Username Service
 *
 * Business-logic layer for updating a user's username.
 * Validates uniqueness before persisting to prevent race conditions
 * from surfacing as opaque Prisma P2002 errors on the client.
 *
 * No Prisma calls here — all DB interaction is delegated to the data layer.
 *
 * @param userId   - Database ID of the authenticated user
 * @param username - The new username (already format-validated by the action)
 *
 * @throws Error when the username is already taken by another user
 */

import {
  checkUsernameAvailabilityData,
  updateUsernameData,
} from '@/features/user-profile/data';
import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants';

export async function updateUsernameService(userId: string, username: string): Promise<void> {
  const isAvailable = await checkUsernameAvailabilityData(username, userId);

  if (!isAvailable) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN);
  }

  await updateUsernameData(userId, username);
}
