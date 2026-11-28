import type { GetPaymentActionFlagsInput, PaymentActionFlags } from '@/features/sales/types/order-detail.types';
import { isProviderBackedMpPayment } from '@/features/sales/utils/mp-payment-kind';
import { getPaymentShiftAccess } from '@/features/sales/utils/order-detail-cash';

/**
 * Which actions a payment gets (point 13, cash registers R6): each one with its permission (the
 * server checks it too). A real Mercado Pago payment goes back through a refund; one typed in by
 * hand can be changed or voided like a transfer (sales-bajo-mp-payment-change.md).
 */
export function getPaymentActionFlags({
  payment,
  orderLifecycleStatus,
  canUpdateOrders,
  canProcessRefunds,
  cashContext,
}: GetPaymentActionFlagsInput): PaymentActionFlags {
  // A payment of someone else's open shift, or of a closed one, only for whoever the server lets change it
  const shiftAccess = getPaymentShiftAccess(payment.cashShiftId, cashContext);
  const isActionable = shiftAccess.allowed && payment.status === 'CAPTURED' && !isProviderBackedMpPayment(payment);

  return {
    canChange: canUpdateOrders && isActionable && orderLifecycleStatus !== 'CANCELLED',
    canVoid: canProcessRefunds && isActionable && !['CANCELLED', 'COMPLETED'].includes(orderLifecycleStatus),
    shiftAccess,
  };
}
