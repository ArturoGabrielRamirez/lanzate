'use server';

import * as yup from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { CASH_AMOUNT_MAX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { revealCashShiftCloseService } from '@/features/cash-registers/services/reveal-cash-shift-close.service';
import type { RevealCashShiftCloseResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/** Whether a number has at most two decimal places, tolerant of float rounding. */
function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true;
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

// No dedicated file: a two-field shape, like `correctCashShiftCountAction`'s (stage 13).
const revealCashShiftCloseSchema = yup.object({
  shiftId: yup.string().trim().required('errors.required'),
  countedCash: yup
    .number()
    .transform((value) => (Number.isNaN(value) ? undefined : value))
    .required('errors.required')
    .min(0, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .max(CASH_AMOUNT_MAX, CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID)
    .test('max-two-decimals', CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID, hasAtMostTwoDecimals),
});

/**
 * Reveal Cash Shift Close Action
 *
 * Spec §4.5. Permission is "being the one who opened the shift", checked
 * inside `revealCashShiftCloseService` — any store access gets past this
 * action's gate.
 */
export async function revealCashShiftCloseAction(data: Record<string, unknown>): Promise<ServerResponse<RevealCashShiftCloseResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await revealCashShiftCloseSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashShiftLockTargetsData(validated.shiftId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id);
    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await revealCashShiftCloseService(
      { storeId: targets.storeId, shiftId: validated.shiftId, countedCash: validated.countedCash },
      actor,
    );

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_REVEALED, result);
  });
}
