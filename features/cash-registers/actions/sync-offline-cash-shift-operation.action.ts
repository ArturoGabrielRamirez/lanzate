'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getOfflineCashShiftLockTargetsData } from '@/features/cash-registers/data/get-cash-shift-lock-targets.data';
import {
  offlineCashMovementOperationSchema,
  offlineCloseCashShiftOperationSchema,
  offlineOpenCashShiftOperationSchema,
} from '@/features/cash-registers/schemas/offline-cash-shift-operation.schema';
import { closeOfflineCashShiftService } from '@/features/cash-registers/services/close-cash-shift.service';
import { createOfflineCashMovementService } from '@/features/cash-registers/services/create-cash-movement.service';
import { getCashActorContext } from '@/features/cash-registers/services/get-cash-actor-context.service';
import { openOfflineCashShiftService } from '@/features/cash-registers/services/open-cash-shift.service';
import type { OfflineCashShiftOperationResult } from '@/features/cash-registers/types/cash-registers.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

const NOT_APPLIED: OfflineCashShiftOperationResult = { applied: false, shiftId: null, conflict: false };

/**
 * Sync Offline Cash Shift Operation Action
 *
 * Stage 19 (spec §4.16): uploads one shift operation the POS queued without
 * connection — `open`, `close` or `movement` — with the same permission the
 * online action asks for (opening: `can_operate_cash_register`; movement:
 * `can_record_cash_movements`; close: the store, the rest is checked in the
 * service against the shift's own cashier). The services keep the online lock
 * order and add idempotency, the `CONFLICT` rule and the device time.
 *
 * Answers `applied: false` (not an error) when the operation does not apply:
 * the store is in "Sin cajas" when the opening arrives, or the shift a close
 * or movement refers to was never recorded. The queue drops it.
 */
export async function syncOfflineCashShiftOperationAction(
  data: Record<string, unknown>,
): Promise<ServerResponse<OfflineCashShiftOperationResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    let result: OfflineCashShiftOperationResult;

    if (data.kind === 'open') {
      const validated = await offlineOpenCashShiftOperationSchema.validate(data, { abortEarly: false, stripUnknown: true });
      const accessContext = await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_operate_cash_register');
      result = await openOfflineCashShiftService(
        {
          storeId: validated.storeId,
          branchId: validated.branchId,
          registerId: validated.registerId,
          countedCash: validated.countedCash,
          differenceReason: validated.differenceReason,
          clientReferenceId: validated.clientReferenceId,
          openedAt: new Date(validated.occurredAt),
        },
        { userId: dbUser.id, isOwner: accessContext.isOwner },
      );
    } else if (data.kind === 'close') {
      const validated = await offlineCloseCashShiftOperationSchema.validate(data, { abortEarly: false, stripUnknown: true });
      const accessContext = await requireStoreAccessForAction(validated.storeId, dbUser.id);
      const targets = await getOfflineCashShiftLockTargetsData(validated.storeId, validated.shift);
      if (!targets) return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.OFFLINE_OPERATION_SYNCED, NOT_APPLIED);
      result = await closeOfflineCashShiftService(
        {
          storeId: validated.storeId,
          shiftId: targets.shiftId,
          registerId: targets.registerId,
          countedCash: validated.countedCash,
          declared: validated.declared,
          differenceReason: validated.differenceReason,
          withdrawal: validated.withdrawal,
          closedAt: new Date(validated.occurredAt),
        },
        { ...getCashActorContext(accessContext), userId: dbUser.id },
      );
    } else if (data.kind === 'movement') {
      const validated = await offlineCashMovementOperationSchema.validate(data, { abortEarly: false, stripUnknown: true });
      const accessContext = await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_record_cash_movements');
      const targets = await getOfflineCashShiftLockTargetsData(validated.storeId, validated.shift);
      if (!targets) return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.OFFLINE_OPERATION_SYNCED, NOT_APPLIED);
      result = await createOfflineCashMovementService(
        {
          storeId: validated.storeId,
          shiftId: targets.shiftId,
          type: validated.type,
          category: validated.category,
          amount: validated.amount,
          reason: validated.reason,
          supplierName: validated.supplierName,
          createdAt: new Date(validated.occurredAt),
        },
        { ...getCashActorContext(accessContext), userId: dbUser.id },
      );
    } else {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.INVALID_REFERENCE);
    }

    if (result.applied && data.kind !== 'movement') {
      revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
      if (data.kind === 'close') revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');
    }

    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.OFFLINE_OPERATION_SYNCED, result);
  });
}
