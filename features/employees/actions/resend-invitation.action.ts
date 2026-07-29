'use server';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { resendInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function resendInvitationAction(invitationId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);

    if (!invitation) {
      throw new Error('Invitación no encontrada.');
    }

    const inviterName = dbUser.displayName ?? dbUser.username ?? dbUser.email;

    await resendInvitationService(
      invitationId,
      invitation.store.name,
      inviterName,
      invitation.email,
      invitation.role,
      invitation.token,
    );

    return formatSuccess('Invitación reenviada.', null);
  });
}
