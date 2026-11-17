import { CASH_ALERT_KINDS } from '@/features/cash-registers/constants/cash-registers.constants';
import { formatSignedCash } from '@/features/cash-registers/utils/format-signed-cash';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { CashRegisterAlertPayload, NotificationTypesTranslator } from '@/features/notifications/types/notification.types';

/**
 * The text of a `CASH_REGISTER_ALERT` (spec §4.13): one message per
 * `payload.kind`, under `global.accountNotifications.types.CASH_REGISTER_ALERT`.
 * `null` when the kind is not one this build knows (an alert from a newer
 * deploy): the caller falls back to the type name.
 */
export function formatCashRegisterAlertMessage(
  rawPayload: Record<string, unknown>,
  t: NotificationTypesTranslator,
): string | null {
  const payload = rawPayload as unknown as CashRegisterAlertPayload;
  if (!CASH_ALERT_KINDS.includes(payload.kind)) return null;

  return t(`CASH_REGISTER_ALERT.${payload.kind}`, {
    register: payload.registerName ?? '?',
    branch: payload.branchName ?? '?',
    cashier: payload.cashierName ?? t('CASH_REGISTER_ALERT.unknownCashier'),
    difference: formatSignedCash(Number(payload.difference ?? 0)),
    amount: formatCurrency(Number(payload.amount ?? 0)),
    adjustmentKind: String(payload.adjustmentKind ?? 'other'),
    closeKind: String(payload.closeKind ?? 'other'),
    previousCount: payload.previousCountedCash == null ? 'none' : formatCurrency(payload.previousCountedCash),
    correctedCount: formatCurrency(Number(payload.correctedCountedCash ?? 0)),
    supplier: payload.supplierName ?? '?',
  });
}
