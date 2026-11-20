'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import { closeCashShiftSchema } from '@/features/cash-registers/schemas/close-cash-shift.schema';
import { closeCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CloseCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Close Cash Shift Action
 *
 * Spec §4.5. "Whoever opened the shift, the owner, or a supervisor" is
 * checked inside `closeCashShiftService` — any store access gets past this
 * action's gate, since the real rule depends on who opened THIS shift.
 */
export async function closeCashShiftAction(data: Record<string, unknown>): Promise<ServerResponse<CloseCashShiftResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await closeCashShiftSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashShiftLockTargetsData(validated.shiftId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id);
    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await closeCashShiftService(
      {
        shiftId: validated.shiftId,
        storeId: targets.storeId,
        registerId: targets.registerId,
        countedCash: validated.countedCash,
        declared: validated.declared,
        differenceReason: validated.differenceReason,
        withdrawal: validated.withdrawal,
      },
      actor,
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
    // Stage 13: closing a shift (counted or not) changes its detail
    revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_CLOSED, result);
  });
}
