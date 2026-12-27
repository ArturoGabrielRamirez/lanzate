import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatCashRegisterAlertMessage } from '@/features/notifications/utils/format-cash-register-alert-message';

import type { NotificationType } from '@prisma/client';
import type { useTranslations } from 'next-intl';


export function formatNotificationMessage(
  type: NotificationType,
  payload: Record<string, unknown>,
  t: ReturnType<typeof useTranslations<'global.accountNotifications.types'>>,
): string {
  switch (type) {
    case 'EMPLOYEE_INVITE_ACCEPTED':
      return t('EMPLOYEE_INVITE_ACCEPTED', { name: String(payload.accepterName ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'EMPLOYEE_INVITE_REJECTED':
      return t('EMPLOYEE_INVITE_REJECTED', { name: String(payload.accepterName ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'ADDED_TO_STORE':
      return t('ADDED_TO_STORE', { storeName: String(payload.storeName ?? '?') });
    case 'PLAN_CHANGED':
      return t('PLAN_CHANGED', { planName: String(payload.newPlan ?? '?') });
    case 'PLAN_ACTIVATED':
      return t('PLAN_ACTIVATED', { planName: String(payload.planName ?? '?') });
    case 'PLAN_CANCELLED':
      return t('PLAN_CANCELLED');
    case 'ORDER_RECEIVED': {
      // An online order (storefront, signed in or as a guest) says so: the store has to follow it up, the buyer is not at the counter
      const isOnline = payload.channel === 'STOREFRONT' || payload.channel === 'GUEST';
      return t(isOnline ? 'ORDER_RECEIVED_ONLINE' : 'ORDER_RECEIVED', { orderNumber: String(payload.orderNumber ?? '?'), storeName: String(payload.storeName ?? '?') });
    }
    case 'WITHDRAWAL_REQUESTED':
      return t('WITHDRAWAL_REQUESTED', { code: String(payload.code ?? '?'), orderNumber: String(payload.orderNumber ?? '-'), storeName: String(payload.storeName ?? '?') });
    case 'ORDER_CANCELLED':
      return t('ORDER_CANCELLED', { orderNumber: String(payload.orderNumber ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'REFUND_PROCESSED':
      return t('REFUND_PROCESSED', { orderNumber: String(payload.orderNumber ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'PRODUCT_CREATED':
      return t('PRODUCT_CREATED', { productName: String(payload.productName ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'PRODUCTS_IMPORTED':
      return t('PRODUCTS_IMPORTED', { count: Number(payload.count ?? 0), storeName: String(payload.storeName ?? '?') });
    case 'BATCH_ADJUSTMENT_SUBMITTED':
      return t('BATCH_ADJUSTMENT_SUBMITTED', { storeName: String(payload.storeName ?? '?') });
    case 'BATCH_ADJUSTMENT_APPROVED':
      return t('BATCH_ADJUSTMENT_APPROVED', { storeName: String(payload.storeName ?? '?') });
    case 'BATCH_ADJUSTMENT_REJECTED':
      return t('BATCH_ADJUSTMENT_REJECTED', { storeName: String(payload.storeName ?? '?'), reason: String(payload.reason ?? '') });
    case 'ORDER_EXPIRED_UNITS':
      return t('ORDER_EXPIRED_UNITS', { orderNumber: String(payload.orderNumber ?? '?'), products: String(payload.products ?? '') });
    case 'ORDER_OFFLINE_WARNINGS':
      return t('ORDER_OFFLINE_WARNINGS', { orderNumber: String(payload.orderNumber ?? '?'), count: Number(payload.count ?? 0) });
    case 'ORDER_PAID':
      return t('ORDER_PAID', { orderNumber: String(payload.orderNumber ?? '?'), storeName: String(payload.storeName ?? '?') });
    case 'ORDER_PAYMENT_ISSUE':
      return t('ORDER_PAYMENT_ISSUE', {
        issue: String(payload.issue ?? 'other'),
        orderNumber: String(payload.orderNumber ?? '?'),
        storeName: String(payload.storeName ?? '?'),
      });
    case 'ORPHAN_POS_PAYMENT':
      return t('ORPHAN_POS_PAYMENT', {
        amount: formatCurrency(Number(payload.amount ?? 0)),
        mpPaymentId: String(payload.mpPaymentId ?? '?'),
        storeName: String(payload.storeName ?? '?'),
      });
    case 'CASH_REGISTER_ALERT':
      return formatCashRegisterAlertMessage(payload, t) ?? type;
    default:
      return type;
  }
}
