import type { ItemProps } from '@/features/global/types/item.types';
import type { OrderStatusTimelineProps } from '@/features/sales/types/order-detail.types';

/**
 * Valid event types for the order timeline.
 * Matches types stored in the database for order events.
 */
export type OrderEventType =
  | 'CREATED'
  | 'STATUS_CHANGED'
  | 'PAYMENT_UPDATED'
  | 'PAYMENT_METHOD_CHANGED'
  | 'FULFILLMENT_UPDATED'
  | 'FULFILLMENT_PICKUP_DONE'
  | 'FULFILLMENT_DELIVERY_DONE'
  | 'FULFILLMENT_DIGITAL_DONE'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'NOTE_ADDED';

/**
 * Re-export of icon variant type for timeline items.
 */
export type IconVariant = NonNullable<ItemProps['iconVariant']>;

/**
 * Represents a milestone that has already occurred.
 */
export interface PastItem {
  kind: 'past';
  id: string;
  type: OrderEventType;
  labelKey: string; // translation key suffix under orders.*
  createdAt: string;
  /** When set, overrides the iconVariant from EVENT_CONFIG for this specific item. */
  iconVariantOverride?: IconVariant;
}

/**
 * Represents a step expected to happen in the future.
 */
export interface FutureItem {
  kind: 'future';
  id: string;
  type: 'PAYMENT_UPDATED' | 'FULFILLMENT_UPDATED' | 'STATUS_CHANGED';
}

/**
 * Discriminated union of all possible timeline item types.
 */
export type TimelineItem = PastItem | FutureItem;

/**
 * Props for the compact mini timeline.
 */
export interface TimelineMiniProps {
  allItems: TimelineItem[];
}

/**
 * Props for the full detailed timeline.
 */
export interface TimelineFullProps {
  allItems: TimelineItem[];
  lifecycleStatus: OrderStatusTimelineProps['lifecycleStatus'];
  paymentStatus: OrderStatusTimelineProps['paymentStatus'];
  fulfillments: OrderStatusTimelineProps['fulfillments'];
}
