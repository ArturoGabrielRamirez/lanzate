'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { sendInvitationService } from '@/features/employees/services/invitation.service';
import type { StoreInvitation } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';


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

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext || accessContext.store.id !== storeId) throw new Error('errors.employees.notFound');
    if (!accessContext.isOwner && !accessContext.permissions.can_manage_employees) {
      throw new Error('errors.employees.unauthorized');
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
