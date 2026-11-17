'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashMovementLockTargetsData } from '@/features/cash-registers/data/cash-movement.data';
import { voidCashMovementSchema } from '@/features/cash-registers/schemas/void-cash-movement.schema';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { voidCashMovementService } from '@/features/cash-registers/services/void-cash-movement.service';
import type { CashShiftMovementRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Void Cash Movement Action
 *
 * Spec §4.7 "Anular". "The shift's own cashier, the owner, or a supervisor"
 * is checked inside `voidCashMovementService` — any store access gets past
 * this action's gate.
 */
export async function voidCashMovementAction(data: Record<string, unknown>): Promise<ServerResponse<CashShiftMovementRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await voidCashMovementSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashMovementLockTargetsData(validated.movementId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.MOVEMENT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id);
    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await voidCashMovementService(
      { movementId: validated.movementId, storeId: targets.storeId, shiftId: targets.shiftId, reason: validated.reason },
      actor,
    );

    // Voiding the expense of a supplier payment reopens it: the screen's pending table and "reservados" line change
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.MOVEMENT_VOIDED, result);
  });
}
