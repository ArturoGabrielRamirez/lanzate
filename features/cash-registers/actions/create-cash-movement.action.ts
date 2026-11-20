'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import { createCashMovementSchema } from '@/features/cash-registers/schemas/cash-movement.schema';
import { createCashMovementService } from '@/features/cash-registers/services/create-cash-movement.service';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { CashShiftMovementRow } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Create Cash Movement Action
 *
 * Spec §4.7 "Registrar". `can_record_cash_movements` is checked here (the
 * owner always passes) AND again inside `createCashMovementService`'s
 * transaction, together with "being the shift's own cashier, or the owner,
 * or a supervisor".
 */
export async function createCashMovementAction(data: Record<string, unknown>): Promise<ServerResponse<CashShiftMovementRow>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const validated = await createCashMovementSchema.validate(data, { abortEarly: false, stripUnknown: true });

    const targets = await getCashShiftLockTargetsData(validated.shiftId);
    if (!targets) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);

    const accessContext = await requireStoreAccessForAction(targets.storeId, dbUser.id, 'can_record_cash_movements');
    const actor = { ...getCashActorContext(accessContext), userId: dbUser.id };

    const result = await createCashMovementService(
      {
        shiftId: validated.shiftId,
        storeId: targets.storeId,
        type: validated.type,
        category: validated.category,
        amount: validated.amount,
        reason: validated.reason,
        supplierName: validated.supplierName,
      },
      actor,
    );

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.MOVEMENT_CREATED, result);
  });
}
