import type { CashAlertKind } from '@/features/cash-registers/types/cash-registers.types';

import type { NotificationType } from '@prisma/client';
import type { useTranslations } from 'next-intl';

export interface OrderReceivedPayload {
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  channel: 'POS' | 'STOREFRONT' | 'GUEST';
  total: number;
}

export interface OrderCancelledPayload {
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  reasonCode: string;
}

export interface RefundProcessedPayload {
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  amount: number;
}

export interface OrderPaymentIssuePayload {
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  issue: 'DUPLICATE_PAYMENT' | 'AMOUNT_MISMATCH' | 'CURRENCY_MISMATCH' | 'PAID_AFTER_CANCEL' | 'OVERPAID';
  expected: number | null;
  received: number | null;
  currency: string | null;
}

export interface OrderPaidPayload {
  storeId: string;
  storeName: string;
  orderId: string;
  orderNumber: string;
  total: number;
}

export interface ProductCreatedPayload {
  storeId: string;
  storeName: string;
  productId: string;
  productName: string;
}

export interface OrphanPosPaymentPayload {
  storeId: string;
  storeName: string;
  mpPaymentId: string;
  amount: number;
  approvedAt: string;
}

export interface BatchAdjustmentSubmittedPayload {
  storeId: string;
  storeName: string;
  adjustmentId: string;
  batchId: string;
  type: string;
  reason: string;
}

export interface BatchAdjustmentApprovedPayload {
  storeId: string;
  storeName: string;
  adjustmentId: string;
  batchId: string;
  approvedByName: string;
}

/** The `global.accountNotifications.types` translator `formatNotificationMessage` receives. */
export type NotificationTypesTranslator = ReturnType<typeof useTranslations<'global.accountNotifications.types'>>;

/** `payload` of a `CASH_REGISTER_ALERT` (spec §4.13); which fields are set depends on `kind`. */
export interface CashRegisterAlertPayload {
  kind: CashAlertKind;
  shiftId?: string | null;
  registerName?: string;
  branchName?: string;
  cashierName?: string | null;
  /** counted − expected (`CLOSE_DIFFERENCE`, `OPENING_DIFFERENCE`) */
  difference?: number;
  /** `LARGE_EXPENSE` */
  amount?: number;
  /** `LATE_ADJUSTMENT`: a `CashShiftAdjustmentKind` */
  adjustmentKind?: string;
  /** `SHIFT_AUTO_CLOSED`: a `CashShiftCloseKind` */
  closeKind?: string;
  previousCountedCash?: number | null;
  correctedCountedCash?: number;
  /** `SUPPLIER_PAYMENT_DIFFERENCE` */
  supplierName?: string;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  payload: Record<string, unknown>;
  storeId: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationsData {
  unreadCount: number;
  items: NotificationItem[];
}

export interface AccountNotificationBellProps {
  data: NotificationsData;
}

export type NotificationCategory = 'all' | 'account' | 'operational';

export interface GetNotificationsPageParams {
  page: number;
  pageSize: number;
  category: NotificationCategory;
}

export interface NotificationsPage {
  entries: NotificationItem[];
  total: number;
}

export interface ResolvedNotificationRecipients {
  recipients: string[];
  storeName: string;
  /** Goes into every payload so a notification can lead to its screen when clicked. */
  storeSubdomain: string;
}

/** Props of one row of the notifications feed: the notification and what to do when it is read. */
export interface NotificationItemRowProps {
  item: NotificationItem;
  onMarkRead: (id: string) => void;
}
