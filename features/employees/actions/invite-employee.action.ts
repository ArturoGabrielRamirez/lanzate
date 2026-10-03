'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreForInvitationData } from '@/features/employees/data/get-store-for-invitation.data';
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

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_employees');

    // Freezes new invitations while the store owner's account has a pending
    // deletion — same actor-risk pattern as create-branch.service.ts: an
    // employee with can_manage_employees could otherwise onboard someone new
    // while the owner is locked out of this screen by the route gate
    // (docs/account-store-branch-lifecycle.md §7).
    if (await isStoreOwnerPendingDeletionData(storeId)) {
      throw new Error('errors.employees.ownerPendingDeletion');
    }

    const validatedData = await inviteEmployeeSchema.validate(formData, {
      abortEarly: false,
      stripUnknown: true,
    });

    const store = await getStoreForInvitationData(storeId);
    const storeName = store?.name ?? 'la tienda';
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
