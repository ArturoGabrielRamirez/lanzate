import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { resolvePaymentCashShift } from '@/features/cash-registers/services/resolve-payment-cash-shift.service';
import type {
  ResolveRefundCashSourceInput,
  ResolveRefundCashSourceResult,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';

const AS_BEFORE: ResolveRefundCashSourceResult = { cashSource: null, cashShiftId: null };

/**
 * Resolve Refund Cash Source
 *
 * Where the money of a LOCAL refund (a manual refund, or the deposit given
 * back when cancelling) comes from, and which shift it leaves (spec §4.10).
 * Mercado Pago refunds never come through here: they never touch the drawer.
 *
 * - Store outside the release flag, `DISABLED` mode, or no `cashActor`: nothing
 *   changes, `cashSource` and `cashShiftId` stay `null` and the `cashSource`
 *   the client sent is ignored.
 * - Otherwise `cashSource` is required (`REFUND_CASH_SOURCE_REQUIRED`).
 * - `OUTSIDE_DRAWER`: no shift is looked at (`cashShiftId` null); the balance
 *   shows it as a return.
 * - `CASH_DRAWER`: `resolvePaymentCashShift('REFUND')` — the refunder's open
 *   shift (the money leaves today, from the current shift, even for an old
 *   sale); without one an employee is rejected and the owner refunds "sin caja".
 *
 * Lock order (§4.0): call it right after the order lock and before anything
 * is written; the shift is taken `FOR SHARE`, a leaf.
 */
export async function resolveRefundCashSource(input: ResolveRefundCashSourceInput): Promise<ResolveRefundCashSourceResult> {
  const { tx, storeId, actorUserId, actor, cashSource } = input;

  if (!actor || !isCashRegistersAvailable(storeId)) return AS_BEFORE;

  const settings = await getStoreCashSettingsData(tx, storeId);
  if (settings.mode === 'DISABLED') return AS_BEFORE;

  if (!cashSource) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
  if (cashSource === 'OUTSIDE_DRAWER') return { cashSource, cashShiftId: null };

  const shift = await resolvePaymentCashShift({
    tx,
    storeId,
    actorUserId,
    actor,
    settings,
    channel: 'REFUND',
    hasCash: true,
  });
  return { cashSource, cashShiftId: shift.shiftId };
}
