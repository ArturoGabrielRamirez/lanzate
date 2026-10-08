'use server';

/**
 * Get Liked Products Server Action
 *
 * Public server action that fetches the liked products for a given user.
 * Called by the ProfileTabs "Me gusta" tab client component.
 *
 * No authentication required — the visibility check (showLikedProducts) is
 * performed in the UI layer based on props passed from the Server Component page.
 *
 * @param userId - Database ID of the user whose liked products are being fetched
 * @returns ServerResponse with array of LikedProductEntry or error
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getLikedProductsData } from '@/features/user-profile/data';
import type { LikedProductEntry } from '@/features/user-profile/types';

export async function getLikedProductsAction(userId: string) {
  return actionWrapper<LikedProductEntry[]>(async () => {
    const items = await getLikedProductsData(userId);
    return formatSuccess('userProfile.success.likesLoaded', items);
  });
}
