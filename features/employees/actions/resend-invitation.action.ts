'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { resendInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function resendInvitationAction(invitationId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);
    if (!invitation) throw new Error('errors.employees.invitationNotFound');

    // Verifies access, permission, and that the store is not disabled/closed.
    await requireStoreAccessForAction(invitation.storeId, dbUser.id, 'can_manage_employees');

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

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.invitationResent', null);
  });
}
