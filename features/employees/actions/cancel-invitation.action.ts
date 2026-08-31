'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { cancelInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function cancelInvitationAction(
  invitationId: string,
  subdomain: string,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);

    if (!invitation) {
      throw new Error('errors.employees.invitationNotFound');
    }

    await cancelInvitationService(invitationId, dbUser.id, invitation.storeId);

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.invitationCancelled', null);
  });
}
