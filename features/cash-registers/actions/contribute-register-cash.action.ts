'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashRegisterLockTargetsData } from '@/features/cash-registers/data/get-cash-register-lock-targets.data';
import { registerCashBetweenShiftsSchema } from '@/features/cash-registers/schemas/register-cash-between-shifts.schema';
import { contributeRegisterCashService } from '@/features/cash-registers/services/contribute-register-cash.service';
import type { RegisterCashBetweenShiftsResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Contribute Register Cash Action
 *
 * Spec §4.17 "Aportar efectivo". `can_supervise_cash_registers` — the owner
 * always passes.
 */
export async function contributeRegisterCashAction(data: Record<string, unknown>): Promise<ServerResponse<RegisterCashBetweenShiftsResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await registerCashBetweenShiftsSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashRegisterLockTargetsData(validated.registerId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');

    const result = await contributeRegisterCashService(
      { registerId: validated.registerId, storeId: targets.storeId, branchId: targets.branchId, amount: validated.amount, reason: validated.reason },
      { userId: dbUser.id },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.CASH_CONTRIBUTED, result);
  });
}
