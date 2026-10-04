'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreInvitationByIdData } from '@/features/employees/data/get-store-invitation-by-id.data';
import { resendInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function resendInvitationAction(invitationId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const invitation = await getStoreInvitationByIdData(invitationId);
    if (!invitation) throw new Error('errors.employees.invitationNotFound');

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext || accessContext.store.id !== invitation.storeId) throw new Error('errors.employees.invitationNotFound');
    if (!accessContext.isOwner && !accessContext.permissions.can_manage_employees) {
      throw new Error('errors.employees.unauthorized');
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

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.invitationResent', null);
  });
}
