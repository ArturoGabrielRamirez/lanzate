import type { CashEvent } from '@/features/cash-registers/types/cash-registers.types';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils/fire-log';

/**
 * Notify Cash Event
 *
 * The single hook for every cash-registers event (spec §4.13): each stage
 * that adds a point of §4.3 to §4.12 calls it right there, with the kind and
 * the data (hallazgo 11 of the review 2) — so stage 15, which adds the real
 * notifications and the close email, never has to go back and touch the
 * sales, Mercado Pago or employees services again.
 *
 * Until stage 15 this only does `fireLog`. From stage 15 on, a difference at
 * opening/closing and the other alert kinds of §4.13 also fire a
 * `CASH_REGISTER_ALERT` notification to the owner and supervisors (and, for
 * `SHIFT_OPENED`, to the previous shift's cashier) — none of that exists yet.
 */
export function notifyCashEvent(event: CashEvent): void {
  switch (event.kind) {
    case 'SHIFT_OPENED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SHIFT_OPENED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
      });
      break;
    case 'SHIFT_CLOSED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SHIFT_CLOSED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
      });
      break;
    case 'MOVEMENT_CREATED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_MOVEMENT_CREATED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
      });
      break;
    case 'MOVEMENT_VOIDED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_MOVEMENT_VOIDED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
      });
      break;
    case 'REGISTER_WITHDRAWAL':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_REGISTER_WITHDRAWAL,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
      });
      break;
    case 'REGISTER_CONTRIBUTION':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_REGISTER_CONTRIBUTION,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
      });
      break;
    case 'SHIFT_AUTO_CLOSED':
      // Same activity action as a counted close; `closeKind` tells them apart.
      // Stage 15 sends the CASH_REGISTER_ALERT (`SHIFT_AUTO_CLOSED`).
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SHIFT_CLOSED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
        metadata: { closeKind: event.closeKind, cashierUserId: event.cashierUserId },
      });
      break;
    case 'COUNT_CORRECTED':
      // Stage 15 sends the CASH_REGISTER_ALERT (`COUNT_CORRECTED`) to the owner and supervisors.
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SHIFT_COUNT_CORRECTED,
        entityType: ENTITY_TYPES.CASH_SHIFT,
        entityId: event.shiftId,
        metadata: {
          correctionId: event.correctionId,
          previousCountedCash: event.previousCountedCash,
          correctedCountedCash: event.correctedCountedCash,
        },
      });
      break;
    case 'LATE_ADJUSTMENT':
      // Nothing to log yet: there is no activity action for it, and the
      // adjustment row itself is the record. Stage 15 sends the
      // CASH_REGISTER_ALERT (`LATE_ADJUSTMENT`) to the owner and supervisors.
      break;
  }
  // TODO(stage 15): CASH_REGISTER_ALERT notifications + the close email (spec §4.13).
}
