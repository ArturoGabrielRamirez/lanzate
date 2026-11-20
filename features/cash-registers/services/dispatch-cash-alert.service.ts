import { CASH_ALERT_PERMISSION } from '@/features/cash-registers/constants/cash-registers.constants';
import { countMovementsAfterRevealData } from '@/features/cash-registers/data/count-movements-after-reveal.data';
import { getCashAlertContextData } from '@/features/cash-registers/data/get-cash-alert-context.data';
import { sendCashShiftClosedEmailService } from '@/features/cash-registers/services/send-cash-shift-closed-email.service';
import type {
  CashAlertContext,
  CashAlertKind,
  CashEvent,
} from '@/features/cash-registers/types/cash-registers.types';
import { fireNotification, fireNotificationTo } from '@/features/notifications/utils/fire-notification';

const round2 = (value: number) => Math.round(value * 100) / 100;

/** The part of the payload every alert shares: what the text says about where and who. */
function basePayload(kind: CashAlertKind, context: CashAlertContext, shiftId: string | null): Record<string, unknown> {
  return {
    kind,
    shiftId,
    registerName: context.registerName,
    branchName: context.branchName,
    cashierName: context.cashierName,
  };
}

/** Owner and supervisors, never the one who did it (spec §4.13). */
function alertSupervisors(storeId: string, actorUserId: string | null, payload: Record<string, unknown>): void {
  fireNotification({
    storeId,
    type: 'CASH_REGISTER_ALERT',
    permission: CASH_ALERT_PERMISSION,
    excludeUserId: actorUserId ?? undefined,
    payload,
  });
}

/**
 * Dispatch Cash Alert Service
 *
 * What `notifyCashEvent` adds from stage 15 on (spec §4.13): the
 * `CASH_REGISTER_ALERT` notifications of each event and the closing receipt by
 * mail. Runs after the commit of the action that raised the event, and is
 * called without waiting, so it never fails or slows the cash operation:
 * `notifyCashEvent` catches whatever it throws.
 *
 * Alerted here: `CLOSE_DIFFERENCE` (past the store's tolerance),
 * `OPENING_DIFFERENCE` (to the supervisors and to the previous cashier),
 * `LARGE_EXPENSE` (an expense at or above the store's threshold),
 * `LATE_ADJUSTMENT`, `SHIFT_AUTO_CLOSED`, `COUNT_CORRECTED` and
 * `MOVEMENTS_AFTER_REVEAL` (at close, when a standing movement was recorded
 * after the expected cash was shown), and `OFFLINE_OPEN_CONFLICT` (stage
 * 19: an opening made without connection that clashed and stayed as
 * `CONFLICT`), and `SUPPLIER_PAYMENT_DIFFERENCE` (stage 16: a pending supplier
 * payment paid for an amount other than the assigned one).
 */
export async function dispatchCashAlertService(event: CashEvent): Promise<void> {
  switch (event.kind) {
    case 'SHIFT_OPENED': {
      if (event.openingDifference === 0) return;

      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      const payload = { ...basePayload('OPENING_DIFFERENCE', context, event.shiftId), difference: event.openingDifference };
      alertSupervisors(event.storeId, event.actorUserId, payload);

      // The cashier who handed the register over also hears about the difference,
      // unless they are the one opening or already got the supervisors' alert.
      const previous = context.previousCashierUserId;
      if (previous && previous !== event.actorUserId && !context.previousCashierIsSupervisor) {
        fireNotificationTo(previous, 'CASH_REGISTER_ALERT', { storeId: event.storeId, storeName: context.storeName, ...payload }, event.storeId);
      }
      return;
    }

    case 'SHIFT_CLOSED': {
      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      if (Math.abs(round2(event.difference)) > context.settings.closeTolerance) {
        alertSupervisors(
          event.storeId,
          event.actorUserId,
          { ...basePayload('CLOSE_DIFFERENCE', context, event.shiftId), difference: event.difference },
        );
      }

      // Movements recorded after seeing the expected cash: one alert per close.
      if ((await countMovementsAfterRevealData(event.storeId, event.shiftId)) > 0) {
        alertSupervisors(event.storeId, event.actorUserId, basePayload('MOVEMENTS_AFTER_REVEAL', context, event.shiftId));
      }

      // The receipt goes to the owner and the supervisors; its own failure is logged, not thrown.
      sendCashShiftClosedEmailService(event.storeId, event.shiftId, context)
        .catch((e) => console.error('[dispatchCashAlertService] Close email error:', e));
      return;
    }

    case 'MOVEMENT_CREATED': {
      if (event.type !== 'EXPENSE') return;

      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      const threshold = context?.settings.largeExpenseThreshold ?? null;
      if (!context || threshold === null || event.amount < threshold) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        { ...basePayload('LARGE_EXPENSE', context, event.shiftId), amount: event.amount, category: event.category },
      );
      return;
    }

    case 'REGISTER_WITHDRAWAL': {
      const context = await getCashAlertContextData(event.storeId, { registerId: event.registerId });
      const threshold = context?.settings.largeExpenseThreshold ?? null;
      if (!context || threshold === null || event.amount < threshold) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        { ...basePayload('LARGE_EXPENSE', context, null), amount: event.amount, category: 'OWNER_WITHDRAWAL' },
      );
      return;
    }

    case 'LATE_ADJUSTMENT': {
      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        { ...basePayload('LATE_ADJUSTMENT', context, event.shiftId), adjustmentKind: event.adjustmentKind },
      );
      return;
    }

    case 'SHIFT_AUTO_CLOSED': {
      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        { ...basePayload('SHIFT_AUTO_CLOSED', context, event.shiftId), closeKind: event.closeKind },
      );
      return;
    }

    case 'COUNT_CORRECTED': {
      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        {
          ...basePayload('COUNT_CORRECTED', context, event.shiftId),
          previousCountedCash: event.previousCountedCash,
          correctedCountedCash: event.correctedCountedCash,
        },
      );
      return;
    }

    case 'OFFLINE_OPEN_CONFLICT': {
      // Stage 19 (P2 (a)): an offline opening clashed with another shift and stayed apart
      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      alertSupervisors(event.storeId, event.actorUserId, basePayload('OFFLINE_OPEN_CONFLICT', context, event.shiftId));
      return;
    }

    case 'SUPPLIER_PAYMENT_PAID': {
      // Stage 16 (P4): paying a pending payment never raises LARGE_EXPENSE; it only
      // alerts when what was paid differs from what was assigned
      const difference = round2(event.paidAmount - event.assignedAmount);
      if (difference === 0) return;

      const context = await getCashAlertContextData(event.storeId, { shiftId: event.shiftId });
      if (!context) return;

      alertSupervisors(
        event.storeId,
        event.actorUserId,
        {
          ...basePayload('SUPPLIER_PAYMENT_DIFFERENCE', context, event.shiftId),
          difference,
          amount: event.paidAmount,
          supplierName: event.supplierName,
        },
      );
      return;
    }

    case 'MOVEMENT_VOIDED':
    case 'REGISTER_CONTRIBUTION':
    case 'SUPPLIER_PAYMENT_ASSIGNED':
    case 'SUPPLIER_PAYMENT_UPDATED':
    case 'SUPPLIER_PAYMENT_CANCELLED':
      return;
  }
}
