/**
 * Purge Anonymized Auth Users Service
 *
 * Deletes the Supabase Auth user for every anonymized account that hasn't
 * been purged yet. finalizeAccountDeletionAction already does this, but
 * only fires if the browser happens to poll isAnonymized after the fact —
 * an account whose owner never opens the app again keeps a live Auth user
 * indefinitely. This is the server-to-server fallback, same pattern as the
 * other day-30 cleanup crons (force-close-abandoned-stores,
 * cancel-anonymized-subscriptions, purge-anonymized-profile-media): one
 * user's failure doesn't block the rest of the batch.
 *
 * Called only by the /api/profile/purge-anonymized-auth-users cron
 * endpoint — never directly by a user-facing action.
 */

import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { createDeletionLogData } from '@/features/profile/data/create-deletion-log.data';
import { getAnonymizedUsersWithoutAuthPurgeData } from '@/features/profile/data/get-anonymized-users-without-auth-purge.data';

export interface PurgeAnonymizedAuthUsersResult {
  purgedCount: number;
  purgedUserIds: string[];
  failedUserIds: string[];
}

export async function purgeAnonymizedAuthUsersService(): Promise<PurgeAnonymizedAuthUsersResult> {
  const candidates = await getAnonymizedUsersWithoutAuthPurgeData();

  const purgedUserIds: string[] = [];
  const failedUserIds: string[] = [];

  for (const user of candidates) {
    const success = await deleteAuthUserData(user.supabaseId);

    if (!success) {
      failedUserIds.push(user.id);
      continue;
    }

    try {
      await createDeletionLogData({ userId: user.id, action: 'AUTH_USER_PURGED' });
      purgedUserIds.push(user.id);
    } catch (error) {
      // The Auth user is gone either way — if only the log write failed,
      // log it for visibility but don't count it as a failure to retry;
      // re-running deleteAuthUserData on an already-deleted user is a
      // harmless no-op (see its "already gone" handling).
      purgedUserIds.push(user.id);
      console.error(
        `[purgeAnonymizedAuthUsersService] Auth user ${user.id} purged but failed to write the audit log:`,
        error
      );
    }
  }

  return {
    purgedCount: purgedUserIds.length,
    purgedUserIds,
    failedUserIds,
  };
}
