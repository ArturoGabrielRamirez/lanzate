/**
 * NotificationBell Component Type Definitions
 *
 * Generic, extensible types designed so the NotificationBell can accommodate
 * future notification categories (order updates, store events, etc.) beyond
 * the initial follow-request use case — without requiring component API changes.
 *
 * All component prop types live here and are imported by the component file.
 * They are never defined inline.
 */

import type { buttonVariants } from '@/features/shadcn/components/ui/button';

import type { VariantProps } from 'class-variance-authority';


// ---------------------------------------------------------------------------
// ButtonVariant — derived from shadcn button cva so callers use the same set
// ---------------------------------------------------------------------------

export type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];

// ---------------------------------------------------------------------------
// NotificationAction
//
// A single action (button) displayed inside a notification item.
// The `onClick` handler is provided by the caller so the component stays
// decoupled from specific server actions.
//
// The return type is `void | Promise<void>` to accommodate both synchronous
// and asynchronous handlers. The component awaits the result and shows a
// toast on uncaught errors so callers only need to throw on failure.
// ---------------------------------------------------------------------------

export interface NotificationAction {
  /** Button label shown to the user. */
  label: string;
  /**
   * Called when the user clicks the action button.
   * May be async — the component awaits and shows a toast on uncaught errors.
   */
  onClick: () => void | Promise<void>;
  /** Optional shadcn button variant. Defaults to 'default'. */
  variant?: ButtonVariant;
}

// ---------------------------------------------------------------------------
// NotificationItem
//
// Generic shape for a single item shown inside the notification panel.
// The `type` string discriminates between different notification categories
// (e.g. 'follow_request', 'order_update') and can be extended freely.
// ---------------------------------------------------------------------------

export interface NotificationItem {
  /** Unique identifier for this notification (e.g. UserFollow.id). */
  id: string;
  /**
   * Discriminant for the notification category.
   * Current value: 'follow_request'.
   * Future values: 'order_update' | 'store_event' | etc.
   */
  type: string;
  /** Optional avatar URL of the actor (requester, buyer, etc.). */
  avatar: string | null;
  /** Primary text label (e.g. '@username', 'Order #123'). */
  label: string;
  /** Link to the relevant entity (profile page, order page, etc.). */
  href: string;
  /** Array of action buttons shown alongside this item. */
  actions: NotificationAction[];
}

// ---------------------------------------------------------------------------
// NotificationBellProps
// ---------------------------------------------------------------------------

export interface NotificationBellProps {
  /** List of notification items to display in the panel. */
  items: NotificationItem[];
  /**
   * Total count shown on the badge overlay.
   * When 0, the badge is not rendered.
   */
  count: number;
}
