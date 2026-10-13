'use server';

import { requireAuth } from '@/features/auth/utils';
import { declineInvitationService } from '@/features/employees/services/invitation-acceptance.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function declineInvitationAction(token: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    await declineInvitationService(token, dbUser.id, dbUser.email);

    return formatSuccess('success.employees.invitationDeclined', null);
  });
}
