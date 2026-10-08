'use server';

import { requireAuth } from '@/features/auth/utils';
import { acceptInvitationService } from '@/features/employees/services/invitation-acceptance.service';
import type { StoreEmployee } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';


export async function acceptInvitationAction(token: string) {
  return actionWrapper<StoreEmployee>(async () => {
    const { dbUser } = await requireAuth();

    const employee = await acceptInvitationService(token, dbUser.id, dbUser.email);

    return formatSuccess('success.employees.invitationAccepted', employee);
  });
}
