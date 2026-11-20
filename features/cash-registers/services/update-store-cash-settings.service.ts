import { CashRegisterMode } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockStoreForCashSettingsData } from '@/features/cash-registers/data/cash-locks.data';
import { countOpenCashShiftsForStoreData, upsertStoreCashSettingsData } from '@/features/cash-registers/data/upsert-store-cash-settings.data';
import type { StoreCashSettingsRow, UpdateStoreCashSettingsInput } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { prisma } from '@/lib/prisma';

/**
 * Update Store Cash Settings Service
 *
 * Spec §4.1. Lock order: store `FOR UPDATE` when the save moves the mode to
 * `DISABLED` (same pattern as `delete-store.service.ts:99`), `FOR NO KEY
 * UPDATE` for any other save → count open shifts (only when moving to
 * `DISABLED`) → upsert [store] (hallazgo 18).
 *
 * The release flag (§4.18) is checked here, before the transaction opens:
 * a store outside it can only ever save `DISABLED` — the server doesn't
 * trust the selector being hidden on the client.
 */
export async function updateStoreCashSettingsService(
  input: UpdateStoreCashSettingsInput,
  actor: { userId: string },
): Promise<StoreCashSettingsRow> {
  if (input.mode !== CashRegisterMode.DISABLED && !isCashRegistersAvailable(input.storeId)) {
    throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    const movingToDisabled = input.mode === CashRegisterMode.DISABLED;
    await lockStoreForCashSettingsData(tx, input.storeId, movingToDisabled);

    if (movingToDisabled) {
      const openShifts = await countOpenCashShiftsForStoreData(tx, input.storeId);
      if (openShifts > 0) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.SETTINGS_OPEN_SHIFTS);
    }

    return upsertStoreCashSettingsData(tx, input);
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.CASH_SETTINGS_UPDATED,
    entityType: ENTITY_TYPES.STORE,
    entityId: input.storeId,
  });

  return result;
}
