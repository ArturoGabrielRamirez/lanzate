'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { sendInvitationService } from '@/features/employees/services/invitation.service';
import type { StoreInvitation } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function inviteEmployeeAction(
  storeId: string,
  subdomain: string,
  formData: Record<string, unknown>,
) {
  return actionWrapper<StoreInvitation>(async () => {
    const { authUser, dbUser } = await requireAuth();

    const validatedData = await inviteEmployeeSchema.validate(formData, {
      abortEarly: false,
      stripUnknown: true,
    });

    // Verifies access, permission, and that the store is not disabled/closed.
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_employees');

    // Freeze new invitations while the owner has a pending account deletion —
    // onboarding someone new while the store is about to force-close would
    // leave them stranded with no one to manage it.
    if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
      throw new Error('errors.employees.ownerPendingDeletion');
    }

    const storeName = accessContext.store.name;
    const inviterName =
      dbUser.displayName ??
      (authUser.user_metadata?.full_name as string | undefined) ??
      (authUser.user_metadata?.name as string | undefined) ??
      dbUser.username ??
      dbUser.email;

    const invitation = await sendInvitationService(
      storeId,
      storeName,
      inviterName,
      dbUser.id,
      validatedData,
    );

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('success.employees.invitationSent', invitation);
  });
}
