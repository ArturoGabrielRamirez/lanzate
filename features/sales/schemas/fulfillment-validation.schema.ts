/**
 * Fulfillment Validation Schema
 *
 * Zod schemas for type-safe fulfillment sub-status validation.
 * Per user decision: API-layer validation (Zod) + service-layer validation, NO DB constraints.
 *
 * Rules:
 * - DELIVERY type → deliveryStatus required, others undefined
 * - PICKUP type → pickupStatus required, others undefined
 * - DIGITAL type → digitalStatus required, others undefined
 */

import {
  FulfillmentType,
  DeliveryStatus,
  PickupStatus,
  DigitalStatus,
} from '@prisma/client';
import { z } from 'zod';

/**
 * Fulfillment Update Schema
 *
 * Discriminated union based on type field.
 * Enforces that only the relevant sub-status field is present.
 *
 * @example
 * ```ts
 * // Valid DELIVERY
 * fulfillmentUpdateSchema.parse({
 *   type: 'DELIVERY',
 *   deliveryStatus: 'IN_TRANSIT',
 *   pickupStatus: undefined,
 *   digitalStatus: undefined
 * });
 *
 * // Invalid - DELIVERY with pickupStatus
 * fulfillmentUpdateSchema.parse({
 *   type: 'DELIVERY',
 *   deliveryStatus: 'IN_TRANSIT',
 *   pickupStatus: 'READY_FOR_PICKUP' // ❌ Error
 * });
 * ```
 */
export const fulfillmentUpdateSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(FulfillmentType.DELIVERY),
    deliveryStatus: z.nativeEnum(DeliveryStatus),
    pickupStatus: z.undefined(),
    digitalStatus: z.undefined(),
  }),
  z.object({
    type: z.literal(FulfillmentType.PICKUP),
    pickupStatus: z.nativeEnum(PickupStatus),
    deliveryStatus: z.undefined(),
    digitalStatus: z.undefined(),
  }),
  z.object({
    type: z.literal(FulfillmentType.DIGITAL),
    digitalStatus: z.nativeEnum(DigitalStatus),
    deliveryStatus: z.undefined(),
    pickupStatus: z.undefined(),
  }),
]);

