'use server';

import { declineInvitationService } from '@/features/employees/services/invitation-acceptance.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function declineInvitationAction(token: string) {
  return actionWrapper(async () => {
    await declineInvitationService(token);

    return formatSuccess('success.employees.invitationDeclined', null);
  });
}
