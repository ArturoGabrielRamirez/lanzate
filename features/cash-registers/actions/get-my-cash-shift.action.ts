'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getMyCashShiftService } from '@/features/cash-registers/services/get-my-cash-shift.service';
import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get My Cash Shift Action
 *
 * Spec §4.4. "My own" open shift, never someone else's (that is stage 13,
 * "Historial y detalle de turnos"). Permission: any store access — the
 * screen itself decides what to show from `canOperate`/`isSupervisor`, and
 * the POS blocks a sale without a shift in `REQUIRED` for anyone but the
 * owner (`isOwner`, the only one the server lets sell "sin caja").
 *
 * Stage 19 correction (review 2, finding 1): the POS that keeps a
 * device-local shift (opened without connection, or a "choque sin
 * conexión") sends its `clientReferenceId`, and the answer says whether that
 * shift of this user is already closed (`localShiftClosed`) — a supervisor
 * may have closed it from the cash-registers screen. Without one, or with
 * an invalid one, the field is not sent.
 */
export async function getMyCashShiftAction(
  storeId: string,
  localClientReferenceId?: string | null,
): Promise<ServerResponse<GetMyCashShiftResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id);
    const result = await getMyCashShiftService(storeId, dbUser.id, accessContext, localClientReferenceId);

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_FETCHED, result);
  });
}
