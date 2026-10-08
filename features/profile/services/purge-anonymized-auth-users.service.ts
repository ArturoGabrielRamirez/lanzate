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
 * Also sends the "your account was deleted" confirmation email — the same
 * one finalizeAccountDeletionAction sends when the browser is there to
 * trigger it live. Without this, an account that never reopens the app
 * (the likely case, since they asked to leave) would get the "scheduled"
 * and maybe "cancelled" emails but never the final confirmation
 * (docs/account-store-branch-lifecycle.md §7, #32). `users.email` was
 * already overwritten by the Stage 3 anonymization by the time this runs,
 * so the only place the real address still lives is the Supabase Auth user
 * itself — which is exactly what this function is about to delete. The
 * email must be read BEFORE deleteAuthUserData runs, never after.
 *
 * Called only by the /api/profile/purge-anonymized-auth-users cron
 * endpoint — never directly by a user-facing action.
 */

import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { supabaseAdmin } from '@/features/core';
import { DeletionExecutedEmail } from '@/features/global/components/email-templates/DeletionExecutedEmail';
import { sendEmail } from '@/features/global/services/email.service';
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
    // Last chance to read the real email — once deleteAuthUserData below
    // succeeds, it's gone for good. A failure here just means no email
    // (e.g. already purged by a concurrent run of this same cron, or by
    // finalizeAccountDeletionAction in the meantime) — never blocks the
    // actual purge, which is the part that matters.
    const { data: authUserData } = await supabaseAdmin.auth.admin.getUserById(user.supabaseId);
    const realEmail = authUserData?.user?.email;

    const success = await deleteAuthUserData(user.supabaseId);

    if (!success) {
      failedUserIds.push(user.id);
      continue;
    }

    if (realEmail) {
      sendEmail({
        to: realEmail,
        subject: 'Tu cuenta de Lanzate fue eliminada',
        react: DeletionExecutedEmail({ email: realEmail }),
      }).catch((e) =>
        console.error(`[purgeAnonymizedAuthUsersService] Email error for user ${user.id}:`, e)
      );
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
