'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { getStoreForInvitationData } from '@/features/employees/data/get-store-for-invitation.data';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { sendInvitationService } from '@/features/employees/services/invitation.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

import type { StoreInvitation } from '@prisma/client';

export async function inviteEmployeeAction(
  storeId: string,
  subdomain: string,
  formData: Record<string, unknown>,
) {
  return actionWrapper<StoreInvitation>(async () => {
    const { dbUser } = await requireAuth();

    const validatedData = await inviteEmployeeSchema.validate(formData, {
      abortEarly: false,
      stripUnknown: true,
    });

    const store = await getStoreForInvitationData(storeId);
    const storeName = store?.name ?? 'la tienda';
    const inviterName = dbUser.displayName ?? dbUser.username ?? dbUser.email;

    const invitation = await sendInvitationService(
      storeId,
      storeName,
      inviterName,
      dbUser.id,
      validatedData,
    );

    revalidatePath(`/stores/${subdomain}/operations/employees`);

    return formatSuccess('Invitación enviada exitosamente.', invitation);
  });
}
