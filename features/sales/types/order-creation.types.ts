/**
 * Order Creation Types
 *
 * Type definitions for POS order creation flow.
 * These types bridge the gap between the POS cart UI and the Order/Sale database models.
 *
 * Flow:
 * 1. CartItem[] (UI state) → PosOrderInput (action input)
 * 2. Action validates with schema → Service layer
 * 3. Service creates Order + OrderItems + Sale record
 * 4. Returns PosOrderResult (client-compatible)
 */

/**
 * POS Order Item Input
 *
 * Represents a single item in a POS order.
 * Maps to OrderItem model but uses client-side number type for price.
 */
export interface PosOrderItemInput {
  /**
   * Product variant ID
   * Maps to OrderItem.variantId (nullable in DB for simple products)
   */
  variantId: string | null;

  /**
   * Product ID (required for DB relation)
   * Maps to OrderItem.productId
   */
  productId: string;

  /**
   * Quantity of items
   * Must be positive integer
   */
  quantity: number;

  /**
   * Price per unit at time of sale
   * Uses number type (client-side), will be converted to Prisma Decimal in data layer
   */
  price: number;
}

/**
 * POS Order Input
 *
 * Complete order data submitted from POS checkout.
 * Validated by posOrderSchema before processing.
 */
export interface PosOrderInput {
  /**
   * Store ID for this order
   * Used to create Sale record with auto-incrementing sale number
   */
  storeId: string;

  /**
   * Array of order items
   * Minimum 1 item required (enforced by schema)
   */
  items: PosOrderItemInput[];
}

/**
 * POS Order Result
 *
 * Response data returned after successful order creation.
 * All Decimal fields serialized to number for client consumption.
 */
export interface PosOrderResult {
  /**
   * Created order ID
   */
  orderId: string;

  /**
   * Auto-incremented sale number for the store
   * Display format: "#0001", "#0002", etc.
   */
  saleNumber: number;

  /**
   * Total order amount
   * Serialized from Prisma Decimal to number
   */
  total: number;

  /**
   * Total quantity of items in order
   * Sum of all item quantities
   */
  itemCount: number;

  /**
   * Order creation timestamp
   * ISO 8601 string for client serialization
   */
  createdAt: string;

  /**
   * Order status at creation
   * Always 'PENDING' for POS orders
   */
  status: string;
}
