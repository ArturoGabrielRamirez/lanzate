import { getCashShiftSummaryData } from '@/features/cash-registers/data/get-cash-shift-summary.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { isOwnCashShiftClosedByReferenceData } from '@/features/cash-registers/data/is-own-cash-shift-closed-by-reference.data';
import { localCashShiftReferenceSchema } from '@/features/cash-registers/schemas/offline-cash-shift-operation.schema';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { applyBlindVisibility } from '@/features/cash-registers/utils/apply-blind-visibility';
import type { StoreAccessContext } from '@/features/employees/types/employee.types';
import { prisma } from '@/lib/prisma';

/**
 * Get My Cash Shift Service
 *
 * The body of getMyCashShiftAction, moved out unchanged so the POS startup can
 * reuse it with the access context it already has (no second access query).
 * Spec §4.4. "My own" open shift, never someone else's. The caller has already
 * checked the session and the store access.
 *
 * Stage 19 correction (review 2, finding 1): the POS that keeps a device-local
 * shift sends its `clientReferenceId`, and the answer says whether that shift of
 * this user is already closed (`localShiftClosed`). Without one, or with an
 * invalid one, the field is not sent.
 */
export async function getMyCashShiftService(
  storeId: string,
  userId: string,
  accessContext: StoreAccessContext,
  localClientReferenceId?: string | null,
): Promise<GetMyCashShiftResult> {
  const actor = getCashActorContext(accessContext);

  const settings = await getStoreCashSettingsData(prisma, storeId);
  const summary = await getCashShiftSummaryData(storeId, userId);

  const shift = summary
    ? applyBlindVisibility(summary, { blindClose: settings.blindClose, viewerIsOwnerOrSupervisor: actor.isSupervisor })
    : null;

  const localReference = localCashShiftReferenceSchema.isValidSync(localClientReferenceId) ? localClientReferenceId : null;
  const localShiftClosed = localReference
    ? await isOwnCashShiftClosedByReferenceData(storeId, userId, localReference)
    : undefined;

  return {
    settings: { mode: settings.mode, blindClose: settings.blindClose, closeTolerance: settings.closeTolerance },
    shift,
    canOperate: actor.canOperate,
    canRecordMovements: actor.canRecordMovements,
    isSupervisor: actor.isSupervisor,
    isOwner: actor.isOwner,
    ...(localShiftClosed !== undefined ? { localShiftClosed } : {}),
  };
}
