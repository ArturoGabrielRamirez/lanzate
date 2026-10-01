import { prisma } from '@/lib/prisma';

/**
 * Get Anonymized Users Without Auth Purge Data
 *
 * Finds anonymized accounts whose Supabase Auth user hasn't been confirmed
 * deleted yet (no 'AUTH_USER_PURGED' UserDeletionLog entry) — candidates
 * for purgeAnonymizedAuthUsersService. This is the server-to-server
 * fallback for finalizeAccountDeletionAction, which only runs if the
 * browser polls isAnonymized after the fact.
 */
export async function getAnonymizedUsersWithoutAuthPurgeData() {
  return prisma.user.findMany({
    where: {
      isAnonymized: true,
      deletionLogs: { none: { action: 'AUTH_USER_PURGED' } },
    },
    select: { id: true, supabaseId: true },
  });
}
