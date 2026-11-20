'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import { correctCashShiftCountSchema } from '@/features/cash-registers/schemas/correct-cash-shift-count.schema';
import { correctCashShiftCountService } from '@/features/cash-registers/services/correct-cash-shift-count.service';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CorrectCashShiftCountResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Correct Cash Shift Count Action
 *
 * Spec §4.6. `can_supervise_cash_registers` (the owner always passes), and
 * the release flag (§4.18).
 */
export async function correctCashShiftCountAction(data: Record<string, unknown>): Promise<ServerResponse<CorrectCashShiftCountResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await correctCashShiftCountSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashShiftLockTargetsData(validated.shiftId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');
    if (!isCashRegistersAvailable(targets.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await correctCashShiftCountService(
      {
        shiftId: validated.shiftId,
        storeId: targets.storeId,
        correctedCountedCash: validated.correctedCountedCash,
        reason: validated.reason,
      },
      actor,
    );

    revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');
    // The history tab lives on the screen's page
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.COUNT_CORRECTED, result);
  });
}
