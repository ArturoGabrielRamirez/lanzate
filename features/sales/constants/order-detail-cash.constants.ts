import type { OrderDetailCashContext } from '@/features/sales/types/order-detail.types';

/**
 * The order detail's cash context when there's none to show: "Sin cajas"
 * (cash registers §6.2). Used when a component gets no context (and as the
 * fallback when it can't be loaded): the detail looks as it did before cash
 * registers, and the server still decides every action.
 */
export const ORDER_DETAIL_NO_CASH_CONTEXT: OrderDetailCashContext = {
  mode: 'DISABLED',
  openShift: null,
  paymentShifts: {},
  isOwner: false,
  isSupervisor: false,
};

/** Wait this long after the refund amount stops changing before asking for the R4 warning (§4.10). */
export const REFUND_CASH_CHECK_DEBOUNCE_MS = 300;
