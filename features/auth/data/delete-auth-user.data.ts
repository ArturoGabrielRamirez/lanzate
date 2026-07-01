import { supabaseAdmin } from '@/features/core';

/**
 * Permanently removes a user from Supabase Auth.
 * Called by finalizeAccountDeletionAction after the DB has been anonymized.
 * Non-throwing: logs errors but does not propagate them — the caller still
 * proceeds with signOut even if Auth deletion fails.
 */
export async function deleteAuthUserData(supabaseUserId: string): Promise<void> {
  const { error } = await supabaseAdmin.auth.admin.deleteUser(supabaseUserId);

  if (error) {
    console.error('[deleteAuthUserData] Failed to delete auth user:', error.message);
  }
}
