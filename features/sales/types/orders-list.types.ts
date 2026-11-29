import type { OrderListItem } from '@/features/sales/types/order-listing.types';

export interface OrdersFooterProps {
  total: number;
  /** Effective page the server read. */
  page: number;
  /** Effective page size the server read (one of the footer's options). */
  pageSize: number;
}

/** The page of orders a URL asks for, already read (and clamped) on the server. */
export interface LoadedOrdersPage {
  orders: OrderListItem[];
  total: number;
  /** Effective page: the asked one, or the last when it was past the end. */
  page: number;
  pageSize: number;
  /** Some filter (search, status, payment, channel, dates) is applied. */
  hasFilters: boolean;
}

export interface OrderRowActionsProps {
  order: OrderListItem;
  subdomain: string;
  isSelected?: boolean;
}

export interface OrderLifecycleBadgeProps {
  status: string;
}

export interface OrdersToolbarProps {
  subdomain: string;
  /** The owner and who can update orders also handle the withdrawal requests: they get the switch. */
  canSeeWithdrawals: boolean;
  /** Requests still waiting for a first answer, shown on the switch. */
  openWithdrawals: number;
  /** Who can sell sees the "Nueva venta" button. */
  canSell: boolean;
}

/** Who can start a sale: the owner (no permissions object) or an employee with their permissions. */
export interface SaleAccessContext {
  isOwner: boolean;
  permissions: { can_create_orders?: boolean; can_update_orders?: boolean } | null;
}
