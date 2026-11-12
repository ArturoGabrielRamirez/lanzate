'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashRegisterLockTargetsData } from '@/features/cash-registers/data/get-cash-register-lock-targets.data';
import { renameCashRegisterSchema } from '@/features/cash-registers/schemas/cash-register.schema';
import { renameCashRegisterService } from '@/features/cash-registers/services/rename-cash-register.service';
import type { CashRegisterRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/** Rename Cash Register Action — spec §4.2 "Renombrar". */
export async function renameCashRegisterAction(data: Record<string, unknown>): Promise<ServerResponse<CashRegisterRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await renameCashRegisterSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashRegisterLockTargetsData(validated.registerId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_manage_branches');

    const result = await renameCashRegisterService(
      { registerId: validated.registerId, storeId: targets.storeId, branchId: targets.branchId, name: validated.name },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REGISTER_RENAMED, result);
  });
}
