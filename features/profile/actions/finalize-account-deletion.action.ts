'use server';

import { cookies } from 'next/headers';

import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { DeletionExecutedEmail } from '@/features/global/components/email-templates/DeletionExecutedEmail';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Finalize Account Deletion Server Action
 *
 * Called by useDeletionPoll once isAnonymized = true is detected.
 * Permanently removes the Supabase Auth user so the person cannot
 * sign in again with their original credentials.
 *
 * Intentionally non-throwing: if the auth user is already gone or
 * deletion fails, the caller still proceeds with signOut + redirect.
 */
export async function finalizeAccountDeletionAction() {
  return actionWrapper(async () => {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return formatSuccess('profile.success.accountDeleted', null);
    }

    const userEmail = user.email;

    await deleteAuthUserData(user.id);

    const cookieStore = await cookies();
    cookieStore.delete('deletion_pending');

    if (userEmail) {
      sendEmail({
        to: userEmail,
        subject: 'Tu cuenta de Lanzate fue eliminada',
        react: DeletionExecutedEmail({ email: userEmail }),
      }).catch((e) => console.error('[finalizeAccountDeletionAction] Email error:', e));
    }

    return formatSuccess('profile.success.accountDeleted', null);
  });
}
