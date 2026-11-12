'use server';

import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_ERROR_MESSAGES, CASH_REGISTERS_SUCCESS_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getCashShiftSummaryData } from '@/features/cash-registers/data/get-cash-shift-summary.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import type { RefundCashCheckInput, RefundCashCheckResult } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import { getOrderStoreIdData } from '@/features/sales/data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { prisma } from '@/lib/prisma';

/**
 * Get Refund Cash Check Action
 *
 * Spec §4.10, "Aviso R4": before confirming a refund (or a deposit given back
 * when cancelling) from the drawer, tells whether the amount is more than the
 * cash the actor's open shift is expected to hold. Only a boolean, never the
 * amount — the expected is hidden from a cashier under a blind close. The
 * server never blocks on it: the dialog just warns.
 *
 * Permission: the one of the dialog that asks — `can_process_refunds` for the
 * manual refund (default), `can_update_orders` for cancelling with a deposit.
 * Without an open shift (or with cash registers off) the answer is `false`.
 */
export async function getRefundCashCheckAction(input: RefundCashCheckInput): Promise<ServerResponse<RefundCashCheckResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(CASH_REGISTERS_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const storeId = await getOrderStoreIdData(input.orderId);
    if (!storeId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND);
    await requireStoreAccessForAction(storeId, dbUser.id, input.source === 'CANCEL' ? 'can_update_orders' : 'can_process_refunds');

    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !isCashRegistersAvailable(storeId)) {
      return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REFUND_CASH_CHECKED, { exceedsExpected: false });
    }

    const settings = await getStoreCashSettingsData(prisma, storeId);
    if (settings.mode === 'DISABLED') {
      return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REFUND_CASH_CHECKED, { exceedsExpected: false });
    }

    const summary = await getCashShiftSummaryData(storeId, dbUser.id);
    return formatSuccess(CASH_REGISTERS_SUCCESS_MESSAGES.REFUND_CASH_CHECKED, {
      exceedsExpected: summary ? amount > summary.expected.cash : false,
    });
  });
}
