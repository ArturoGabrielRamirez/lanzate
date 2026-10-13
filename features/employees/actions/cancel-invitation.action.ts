'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { cancelInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function cancelInvitationAction(invitationId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);
    if (!invitation) throw new Error('errors.employees.invitationNotFound');

    // Verifies access, permission, and that the store is not disabled/closed.
    const accessContext = await requireStoreAccessForAction(invitation.storeId, dbUser.id, 'can_manage_employees');

    // Non-owners can only cancel invitations they themselves sent.
    if (!accessContext.isOwner && invitation.invitedByUserId !== dbUser.id) {
      throw new Error('errors.employees.unauthorized');
    }

    await cancelInvitationService(invitationId, dbUser.id, invitation.storeId);

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.invitationCancelled', null);
  });
}
