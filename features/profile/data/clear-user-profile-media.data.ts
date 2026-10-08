import { prisma } from '@/lib/prisma';

/**
 * Clear User Profile Media Data
 *
 * Nulls avatarUrl and bannerUrl after their storage files have been
 * deleted. Called only after the Supabase Storage removal succeeds —
 * never clear the DB reference before the file is actually gone.
 */
export async function clearUserProfileMediaData(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl: null, bannerUrl: null },
    select: { id: true },
  });
}
