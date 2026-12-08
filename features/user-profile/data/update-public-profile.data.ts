/**
 * Update Public Profile Data Function
 *
 * Updates the public profile fields on a User record. Only the fields
 * present in EditProfileInput are touched; all other User fields are
 * left unchanged.
 *
 * @param userId - Database ID of the user to update
 * @param input  - Partial public profile fields to persist
 */

import { prisma } from '@/features/core';
import type { EditProfileInput } from '@/features/user-profile/types';

/**
 * A text field of the edit form: undefined leaves it as it is, a blank text clears it (null), anything else
 * is saved trimmed. Prisma ignores undefined, so clearing a field needs an explicit null.
 */
function clearable(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value?.trim() || null;
}

export async function updatePublicProfileData(
  userId: string,
  input: Partial<EditProfileInput>,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      displayName: clearable(input.displayName),
      profileBio: clearable(input.profileBio),
      location: clearable(input.location),
      profileIsPublic: input.profileIsPublic,
      showActivity: input.showActivity,
      showLocation: input.showLocation,
      showLikedProducts: input.showLikedProducts,
      showComments: input.showComments,
    },
    select: { id: true },
  });
}
