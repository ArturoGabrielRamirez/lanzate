'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftSummaryData } from '@/features/cash-registers/data/get-cash-shift-summary.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { isOwnCashShiftClosedByReferenceData } from '@/features/cash-registers/data/is-own-cash-shift-closed-by-reference.data';
import { localCashShiftReferenceSchema } from '@/features/cash-registers/schemas/offline-cash-shift-operation.schema';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { applyBlindVisibility } from '@/features/cash-registers/utils/apply-blind-visibility';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { prisma } from '@/lib/prisma';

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
    const actor = getCashActorContext(accessContext);

    const settings = await getStoreCashSettingsData(prisma, storeId);
    const summary = await getCashShiftSummaryData(storeId, dbUser.id);

    const shift = summary
      ? applyBlindVisibility(summary, { blindClose: settings.blindClose, viewerIsOwnerOrSupervisor: actor.isSupervisor })
      : null;

    const localReference = localCashShiftReferenceSchema.isValidSync(localClientReferenceId) ? localClientReferenceId : null;
    const localShiftClosed = localReference
      ? await isOwnCashShiftClosedByReferenceData(storeId, dbUser.id, localReference)
      : undefined;

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.SHIFT_FETCHED, {
      settings: { mode: settings.mode, blindClose: settings.blindClose, closeTolerance: settings.closeTolerance },
      shift,
      canOperate: actor.canOperate,
      canRecordMovements: actor.canRecordMovements,
      isSupervisor: actor.isSupervisor,
      isOwner: actor.isOwner,
      ...(localShiftClosed !== undefined ? { localShiftClosed } : {}),
    });
  });
}
