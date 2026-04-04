/**
 * Sales Schemas Index
 *
 * Barrel export for all sales validation schemas.
 * Follows pattern from features/products/schemas/index.ts
 */

// Re-export schemas
export {
  posOrderSchema,
  posOrderItemSchema,
} from '@/features/sales/schemas/order-creation.schema';

