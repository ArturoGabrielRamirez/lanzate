'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { listCashShiftsSchema } from '@/features/cash-registers/schemas/list-cash-shifts.schema';
import { listCashShiftsService } from '@/features/cash-registers/services/list-cash-shifts.service';
import type { CashShiftHistoryPage } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * List Cash Shifts Action
 *
 * The shift history of the cash-registers screen (spec §6.3). Permission
 * (§7): `can_supervise_cash_registers` (the owner always passes) — a cashier
 * never reads the history, not even their own shifts. Needs the release flag
 * (§4.18).
 */
export async function listCashShiftsAction(data: Record<string, unknown>): Promise<ServerResponse<CashShiftHistoryPage>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await listCashShiftsSchema.validate(data, { abortEarly: false, stripUnknown: true });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_supervise_cash_registers');
    if (!isCashRegistersAvailable(validated.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

    const page = await listCashShiftsService(validated);

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFTS_FETCHED, page);
  });
}
