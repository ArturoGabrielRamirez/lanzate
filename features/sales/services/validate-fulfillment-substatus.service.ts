/**
 * Fulfillment Sub-Status Validation Service
 *
 * Service-layer validation for fulfillment sub-status integrity.
 * Per user decision: Validation in service layer (not DB constraints).
 *
 * Rules:
 * - DELIVERY type → deliveryStatus required, others null
 * - PICKUP type → pickupStatus required, others null
 * - DIGITAL type → digitalStatus required, others null
 *
 * Called before any fulfillment mutation to ensure data integrity.
 */

import type { OrderFulfillment } from '@prisma/client';

/**
 * Validate Fulfillment Sub-Status
 *
 * Enforces that fulfillment has correct sub-status field based on type.
 * Throws descriptive errors if validation fails.
 *
 * @param fulfillment - Partial fulfillment with type + sub-status fields
 * @throws Error if sub-status fields don't match type
 *
 * @example
 * ```ts
 * // Valid DELIVERY
 * validateFulfillmentSubStatus({
 *   type: 'DELIVERY',
 *   deliveryStatus: 'IN_TRANSIT',
 *   pickupStatus: null,
 *   digitalStatus: null
 * }); // ✅ Passes
 *
 * // Invalid - DELIVERY with pickupStatus
 * validateFulfillmentSubStatus({
 *   type: 'DELIVERY',
 *   deliveryStatus: 'IN_TRANSIT',
 *   pickupStatus: 'READY_FOR_PICKUP', // ❌ Error
 *   digitalStatus: null
 * }); // Throws: "DELIVERY fulfillment cannot have pickupStatus or digitalStatus"
 * ```
 */
export function validateFulfillmentSubStatus(
  fulfillment: Pick<
    OrderFulfillment,
    'type' | 'deliveryStatus' | 'pickupStatus' | 'digitalStatus'
  >
): void {
  const { type, deliveryStatus, pickupStatus, digitalStatus } = fulfillment;

  if (type === 'DELIVERY') {
    if (!deliveryStatus) {
      throw new Error('DELIVERY fulfillment requires deliveryStatus');
    }
    if (pickupStatus || digitalStatus) {
      throw new Error(
        'DELIVERY fulfillment cannot have pickupStatus or digitalStatus'
      );
    }
  }

  if (type === 'PICKUP') {
    if (!pickupStatus) {
      throw new Error('PICKUP fulfillment requires pickupStatus');
    }
    if (deliveryStatus || digitalStatus) {
      throw new Error(
        'PICKUP fulfillment cannot have deliveryStatus or digitalStatus'
      );
    }
  }

  if (type === 'DIGITAL') {
    if (!digitalStatus) {
      throw new Error('DIGITAL fulfillment requires digitalStatus');
    }
    if (deliveryStatus || pickupStatus) {
      throw new Error(
        'DIGITAL fulfillment cannot have deliveryStatus or pickupStatus'
      );
    }
  }
}
