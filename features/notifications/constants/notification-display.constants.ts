import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Package,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Store,
  Undo2,
  UserCheck,
  UserX,
  Wallet,
  WifiOff,
  XCircle,
  type LucideIcon,
} from 'lucide-react';

import type { ItemIconVariant } from '@/features/global/types/item.types';

import type { NotificationType } from '@prisma/client';

/**
 * Per-type icon + semantic color for the notifications feed row (Item's
 * iconVariant). Grouped by what happened rather than by account/operational
 * category: rejections/cancellations read as destructive, approvals/acceptance
 * as success, pending-action items as warning, everything else as neutral info.
 */
export const NOTIFICATION_DISPLAY: Record<NotificationType, { icon: LucideIcon; variant: ItemIconVariant }> = {
  EMPLOYEE_INVITE_ACCEPTED: { icon: UserCheck, variant: 'success' },
  EMPLOYEE_INVITE_REJECTED: { icon: UserX, variant: 'destructive' },
  ADDED_TO_STORE: { icon: Store, variant: 'info' },
  PLAN_CHANGED: { icon: RefreshCw, variant: 'info' },
  PLAN_ACTIVATED: { icon: Sparkles, variant: 'success' },
  PLAN_CANCELLED: { icon: XCircle, variant: 'destructive' },
  ORDER_RECEIVED: { icon: ShoppingCart, variant: 'info' },
  WITHDRAWAL_REQUESTED: { icon: Undo2, variant: 'warning' },
  ORDER_CANCELLED: { icon: Ban, variant: 'destructive' },
  REFUND_PROCESSED: { icon: Undo2, variant: 'info' },
  PRODUCT_CREATED: { icon: Package, variant: 'info' },
  PRODUCTS_IMPORTED: { icon: Package, variant: 'success' },
  BATCH_ADJUSTMENT_SUBMITTED: { icon: ClipboardList, variant: 'warning' },
  BATCH_ADJUSTMENT_APPROVED: { icon: CheckCircle2, variant: 'success' },
  BATCH_ADJUSTMENT_REJECTED: { icon: XCircle, variant: 'destructive' },
  ORDER_EXPIRED_UNITS: { icon: Package, variant: 'warning' },
  ORDER_OFFLINE_WARNINGS: { icon: WifiOff, variant: 'warning' },
  ORDER_PAYMENT_ISSUE: { icon: CreditCard, variant: 'warning' },
  ORDER_PAID: { icon: BadgeCheck, variant: 'success' },
  ORPHAN_POS_PAYMENT: { icon: CreditCard, variant: 'warning' },
  // Cash registers: the event is in payload.kind; stage 15 of the cash
  // registers spec writes these rows and their messages
  CASH_REGISTER_ALERT: { icon: Wallet, variant: 'warning' },
};
