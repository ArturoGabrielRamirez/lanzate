import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  PackageCheck,
  RotateCcw,
  ShoppingBag,
  StickyNote,
  Truck,
  XCircle,
} from 'lucide-react';

import type { IconVariant, OrderEventType } from '@/features/sales/types/order-timeline.types';

import type { ReactNode } from 'react';


/**
 * Visual configuration for past events on the timeline.
 */
export const EVENT_CONFIG: Record<OrderEventType, { icon: ReactNode; iconVariant: IconVariant }> = {
  CREATED: { icon: <ShoppingBag className="h-4 w-4" />, iconVariant: 'success' },
  STATUS_CHANGED: { icon: <CheckCircle2 className="h-4 w-4" />, iconVariant: 'success' },
  PAYMENT_UPDATED: { icon: <CreditCard className="h-4 w-4" />, iconVariant: 'success' },
  PAYMENT_METHOD_CHANGED: { icon: <ArrowLeftRight className="h-4 w-4" />, iconVariant: 'info' },
  FULFILLMENT_UPDATED: { icon: <Truck className="h-4 w-4" />, iconVariant: 'info' },
  FULFILLMENT_PICKUP_DONE: { icon: <PackageCheck className="h-4 w-4" />, iconVariant: 'success' },
  FULFILLMENT_DELIVERY_DONE: { icon: <PackageCheck className="h-4 w-4" />, iconVariant: 'success' },
  FULFILLMENT_DIGITAL_DONE: { icon: <PackageCheck className="h-4 w-4" />, iconVariant: 'success' },
  CANCELLED: { icon: <XCircle className="h-4 w-4" />, iconVariant: 'destructive' },
  REFUNDED: { icon: <RotateCcw className="h-4 w-4" />, iconVariant: 'warning' },
  NOTE_ADDED: { icon: <StickyNote className="h-4 w-4" />, iconVariant: 'muted' },
};

/**
 * Visual configuration for future/pending steps on the timeline.
 */
export const FUTURE_CONFIG: Record<
  'PAYMENT_UPDATED' | 'FULFILLMENT_UPDATED' | 'STATUS_CHANGED',
  { icon: ReactNode }
> = {
  PAYMENT_UPDATED: { icon: <CreditCard className="h-4 w-4" /> },
  FULFILLMENT_UPDATED: { icon: <Truck className="h-4 w-4" /> },
  STATUS_CHANGED: { icon: <CheckCircle2 className="h-4 w-4" /> },
};

/**
 * Visual configuration for the main lifecycle status summary card.
 */
export const LIFECYCLE_CONFIG: Record<string, { icon: ReactNode; iconVariant: IconVariant }> = {
  OPEN: { icon: <Clock className="h-6 w-6" />, iconVariant: 'info' },
  COMPLETED: { icon: <CheckCircle2 className="h-6 w-6" />, iconVariant: 'success' },
  CANCELLED: { icon: <XCircle className="h-6 w-6" />, iconVariant: 'destructive' },
  QUOTE: { icon: <FileText className="h-6 w-6" />, iconVariant: 'muted' },
};
