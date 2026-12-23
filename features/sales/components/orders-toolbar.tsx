'use client';

import { NewSaleButton } from '@/features/sales/components/new-sale-button';
import { OrderFilters } from '@/features/sales/components/order-filters';
import type { OrdersToolbarProps } from '@/features/sales/types/orders-list.types';
import { OrdersViewToggle } from '@/features/withdrawal-requests/components/orders-view-toggle';

/**
 * The toolbar slot of the orders page: the filters (search, Filters dialog, active-filters badge),
 * the Orders / Withdrawals switch for who handles withdrawals and, as the primary action and last
 * control of the row, "Nueva venta" for who can sell.
 */
export function OrdersToolbar({ subdomain, canSeeWithdrawals, openWithdrawals, canSell }: OrdersToolbarProps) {
  return (
    <OrderFilters
      trailing={
        canSeeWithdrawals ? <OrdersViewToggle subdomain={subdomain} active="orders" openWithdrawals={openWithdrawals} /> : undefined
      }
      primaryAction={canSell ? <NewSaleButton /> : undefined}
    />
  );
}
