'use server';

import { requireAuth } from '@/features/auth/utils';
import { acceptInvitationService } from '@/features/employees/services/invitation-acceptance.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

import type { StoreEmployee } from '@/features/employees/types';

export async function acceptInvitationAction(token: string) {
  return actionWrapper<StoreEmployee>(async () => {
    const { dbUser } = await requireAuth();

    const employee = await acceptInvitationService(token, dbUser.id, dbUser.email);

    return formatSuccess('Invitación aceptada. Ahora eres parte del equipo.', employee);
  });
}
