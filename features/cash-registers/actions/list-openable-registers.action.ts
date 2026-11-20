'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { ensureMainCashRegisterData } from '@/features/cash-registers/data/ensure-main-cash-register.data';
import { listOpenableRegistersData } from '@/features/cash-registers/data/list-openable-registers.data';
import type { OpenableCashRegisterRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * List Openable Registers Action
 *
 * Every active register of a branch, for the "open a shift" screen (spec
 * §4.3). Runs `ensureMainCashRegisterData` first, as a safety net for a
 * branch that somehow has no active register yet.
 */
export async function listOpenableRegistersAction(
  storeId: string,
  branchId: string,
): Promise<ServerResponse<OpenableCashRegisterRow[]>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_operate_cash_register');

    await ensureMainCashRegisterData(storeId, branchId);

    const registers = await listOpenableRegistersData(storeId, branchId);
    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REGISTERS_FETCHED, registers);
  });
}
