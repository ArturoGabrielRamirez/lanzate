'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import { getOpenCashShiftSummaryByIdData } from '@/features/cash-registers/data/get-cash-shift-summary.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Shift For Close Action
 *
 * Stage 13: what the close dialog needs to close someone else's shift from
 * the cash-registers screen (spec §6.3, §4.5) — the same shape as
 * `getMyCashShiftAction`, but for an OPEN shift read by id, whoever opened it
 * (stage 19: or an unclosed `CONFLICT` one, Horacio's decision (a)).
 *
 * Permission (§7, "Cerrar un turno ajeno"): `can_supervise_cash_registers`
 * (the owner always passes), and the release flag (§4.18). The sums always
 * go out: whoever closes someone else's shift is a supervisor and always sees
 * the expected (S2, Q1). `SHIFT_NOT_OPEN` when the shift is not open anymore
 * (closed elsewhere): the dialog says so and closes.
 */
export async function getCashShiftForCloseAction(shiftId: string): Promise<ServerResponse<GetMyCashShiftResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const targets = await getCashShiftLockTargetsData(shiftId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_supervise_cash_registers');
    if (!isCashRegistersAvailable(targets.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

    const actor = getCashActorContext(accessContext);

    const settings = await getStoreCashSettingsData(prisma, targets.storeId);
    const shift = await getOpenCashShiftSummaryByIdData(targets.storeId, shiftId);
    if (!shift) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_FETCHED, {
      settings: { mode: settings.mode, blindClose: settings.blindClose, closeTolerance: settings.closeTolerance },
      shift,
      canOperate: actor.canOperate,
      canRecordMovements: actor.canRecordMovements,
      isSupervisor: actor.isSupervisor,
      isOwner: actor.isOwner,
    });
  });
}
