'use server';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { resendInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function resendInvitationAction(invitationId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);

    if (!invitation) {
      throw new Error('errors.employees.invitationNotFound');
    }

    await requireStoreAccessForAction(invitation.storeId, dbUser.id, 'can_manage_employees');

    // Resending resets expiresAt another 7 days — same end effect as sending
    // a brand-new invitation, so it gets the same freeze
    // (docs/account-store-branch-lifecycle.md §7).
    if (await isStoreOwnerPendingDeletionData(invitation.storeId)) {
      throw new Error('errors.employees.ownerPendingDeletion');
    }

    const inviterName =
      dbUser.displayName ??
      (authUser.user_metadata?.full_name as string | undefined) ??
      (authUser.user_metadata?.name as string | undefined) ??
      dbUser.username ??
      dbUser.email;

    await resendInvitationService(
      invitationId,
      invitation.store.name,
      inviterName,
      invitation.email,
      invitation.role,
      invitation.token,
    );

    return formatSuccess('success.employees.invitationResent', null);
  });
}
