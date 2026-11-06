export type InventoryReservationRow = {
  id: string
  order_id: string
  order_item_id: string | null
  branch_id: string
  variant_id: string
  quantity: number
  status: 'ACTIVE' | 'RELEASED' | 'CONSUMED'
  created_at: Date
  released_at: Date | null
  consumed_at: Date | null
  /** null = never expires (POS seña) — block 3 */
  expires_at: Date | null
}

export type CreateInventoryReservationInput = {
  orderId: string
  orderItemId?: string | null
  branchId: string
  variantId: string
  quantity: number
  /** Online orders: when the reservation stops holding stock (block 3). */
  expiresAt?: Date | null
}
