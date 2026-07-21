/**
 * Check Username Availability Service
 *
 * Business-logic layer for validating that a requested username is not
 * already taken by another user. Returns true when the username is free.
 *
 * The `userId` is excluded from the check so that a user can re-submit
 * without changing their own username and not receive a "taken" error.
 *
 * No Prisma calls here — all DB interaction is delegated to the data layer.
 *
 * @param username - The username to check (already format-validated by the action)
 * @param userId   - Database ID of the requesting user (excluded from the check)
 * @returns true if the username is available, false if taken by another user
 */

import { checkUsernameAvailabilityData } from '@/features/user-profile/data';

export async function checkUsernameAvailabilityService(
  username: string,
  userId: string,
): Promise<boolean> {
  return checkUsernameAvailabilityData(username, userId);
}
