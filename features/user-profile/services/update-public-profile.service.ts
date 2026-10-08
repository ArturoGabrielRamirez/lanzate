/**
 * Update Public Profile Service
 *
 * Business-logic layer for persisting public profile field changes.
 * Delegates directly to the data layer — no additional business rules
 * are needed beyond Yup schema validation done in the action layer.
 *
 * No Prisma calls here — all DB interaction is delegated to the data layer.
 *
 * @param userId - Database ID of the authenticated user
 * @param input  - Validated public profile fields to update
 */

import { updatePublicProfileData } from '@/features/user-profile/data';
import type { EditProfileInput } from '@/features/user-profile/types';

export async function updatePublicProfileService(
  userId: string,
  input: Partial<EditProfileInput>,
): Promise<void> {
  await updatePublicProfileData(userId, input);
}
