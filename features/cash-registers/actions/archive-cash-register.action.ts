'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashRegisterLockTargetsData } from '@/features/cash-registers/data/get-cash-register-lock-targets.data';
import { archiveCashRegisterSchema } from '@/features/cash-registers/schemas/cash-register.schema';
import { archiveCashRegisterService } from '@/features/cash-registers/services/archive-cash-register.service';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/** Archive Cash Register Action — spec §4.2 "Archivar". */
export async function archiveCashRegisterAction(data: Record<string, unknown>): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await archiveCashRegisterSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashRegisterLockTargetsData(validated.registerId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_manage_branches');

    await archiveCashRegisterService(
      { registerId: validated.registerId, storeId: targets.storeId, branchId: targets.branchId },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REGISTER_ARCHIVED, null);
  });
}
