import { supabaseAdmin } from '@/features/core';

/**
 * Permanently removes a user from Supabase Auth.
 * Called by finalizeAccountDeletionAction (browser-triggered) after the DB
 * has been anonymized, and by purgeAnonymizedAuthUsersService (the
 * server-to-server cron fallback for accounts that never trigger that poll).
 *
 * Non-throwing: logs errors but does not propagate them — finalizeAccountDeletionAction
 * still proceeds with signOut even if Auth deletion fails. Returns whether the
 * auth user is now gone (true on success, and also true if it was already
 * gone — both callers treat that as "nothing left to do" rather than a
 * failure to keep retrying forever).
 */
export async function deleteAuthUserData(supabaseUserId: string): Promise<boolean> {
  const { error } = await supabaseAdmin.auth.admin.deleteUser(supabaseUserId);

  if (!error) return true;

  // Already deleted (e.g. the browser-triggered flow got there first) —
  // that's the desired end state, not a failure.
  const alreadyGone =
    error.code === 'user_not_found' || error.status === 404 || /not.?found/i.test(error.message ?? '');
  if (alreadyGone) return true;

  console.error('[deleteAuthUserData] Failed to delete auth user:', error.message);
  return false;
}
