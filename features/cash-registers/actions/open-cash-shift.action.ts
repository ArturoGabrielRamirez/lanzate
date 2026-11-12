'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { openCashShiftSchema } from '@/features/cash-registers/schemas/open-cash-shift.schema';
import { openCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import type { OpenCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Open Cash Shift Action
 *
 * Spec §4.3. `can_operate_cash_register` is checked here (the owner always
 * passes) AND again inside `openCashShiftService`'s transaction, for a
 * non-owner (hallazgo 6 — closes the race against a removal in between).
 */
export async function openCashShiftAction(data: Record<string, unknown>): Promise<ServerResponse<OpenCashShiftResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await openCashShiftSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const accessContext = await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_operate_cash_register');

    const result = await openCashShiftService(
      {
        storeId: validated.storeId,
        branchId: validated.branchId,
        registerId: validated.registerId,
        countedCash: validated.countedCash,
        differenceReason: validated.differenceReason,
        clientReferenceId: validated.clientReferenceId,
      },
      { userId: dbUser.id, isOwner: accessContext.isOwner },
    );

    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_OPENED, result);
  });
}
