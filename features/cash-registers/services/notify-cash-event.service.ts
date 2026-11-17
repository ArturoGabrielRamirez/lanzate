import { dispatchCashAlertService } from '@/features/cash-registers/services/dispatch-cash-alert.service';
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
 * `fireLog` for the history and, from stage 15, `dispatchCashAlertService`
 * for the `CASH_REGISTER_ALERT` notifications and the closing receipt mail
 * (§4.13). The dispatch is not awaited and never throws: a failed alert or
 * mail is logged and never reaches the cash operation that raised the event.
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
      // The CASH_REGISTER_ALERT (`SHIFT_AUTO_CLOSED`) goes out below, with the dispatch.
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
      // The CASH_REGISTER_ALERT (`COUNT_CORRECTED`) goes out below, with the dispatch.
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
    case 'SUPPLIER_PAYMENT_ASSIGNED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_ASSIGNED,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
        metadata: {
          supplierPaymentId: event.supplierPaymentId,
          supplierName: event.supplierName,
          assignedAmount: event.assignedAmount,
          contributed: event.contributed,
        },
      });
      break;
    case 'SUPPLIER_PAYMENT_UPDATED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_UPDATED,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
        metadata: { supplierPaymentId: event.supplierPaymentId, before: event.before, after: event.after },
      });
      break;
    case 'SUPPLIER_PAYMENT_PAID':
      // The CASH_REGISTER_ALERT (`SUPPLIER_PAYMENT_DIFFERENCE`, only if the amount differs) goes out below, with the dispatch.
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_PAID,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
        metadata: {
          supplierPaymentId: event.supplierPaymentId,
          movementId: event.movementId,
          shiftId: event.shiftId,
          supplierName: event.supplierName,
          assignedAmount: event.assignedAmount,
          paidAmount: event.paidAmount,
        },
      });
      break;
    case 'SUPPLIER_PAYMENT_CANCELLED':
      fireLog({
        userId: event.actorUserId,
        storeId: event.storeId,
        action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_CANCELLED,
        entityType: ENTITY_TYPES.CASH_REGISTER,
        entityId: event.registerId,
        metadata: {
          supplierPaymentId: event.supplierPaymentId,
          supplierName: event.supplierName,
          assignedAmount: event.assignedAmount,
          reason: event.reason,
        },
      });
      break;
    case 'OFFLINE_OPEN_CONFLICT':
      // The opening itself was logged with SHIFT_OPENED. The CASH_REGISTER_ALERT
      // (`OFFLINE_OPEN_CONFLICT`, stage 19) goes out below, with the dispatch.
      break;
    case 'LATE_ADJUSTMENT':
      // Nothing to log: there is no activity action for it, and the adjustment
      // row itself is the record. The CASH_REGISTER_ALERT (`LATE_ADJUSTMENT`)
      // goes out below, with the dispatch.
      break;
  }

  dispatchCashAlertService(event).catch((e) => console.error('[notifyCashEvent] Alert error:', e));
}
