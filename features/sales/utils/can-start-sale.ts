import type { SaleAccessContext } from '@/features/sales/types/orders-list.types';

/**
 * Who can start a sale from the orders list ("Nueva venta"): the owner and the employees who can
 * create orders, the same ones the POS lets in (its stores and its actions require
 * `can_create_orders`). Whoever only updates orders sees the list but not the button.
 */
export function canStartSale(accessContext: SaleAccessContext): boolean {
  return accessContext.isOwner || Boolean(accessContext.permissions?.can_create_orders);
}
