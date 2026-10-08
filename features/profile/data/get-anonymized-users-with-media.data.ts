import { prisma } from '@/lib/prisma';

/**
 * Get Anonymized Users With Media Data
 *
 * Finds every anonymized user that still has an avatar or banner file
 * referenced in Supabase Storage. The SQL anonymization cron only wipes
 * text columns (it can't call the Storage API) — this is the app-layer
 * follow-up that deletes the actual files and clears the URL columns.
 * See purgeAnonymizedProfileMediaService.
 */
export async function getAnonymizedUsersWithMediaData() {
  return prisma.user.findMany({
    where: {
      isAnonymized: true,
      OR: [{ avatarUrl: { not: null } }, { bannerUrl: { not: null } }],
    },
    select: { id: true, avatarUrl: true, bannerUrl: true },
  });
}
