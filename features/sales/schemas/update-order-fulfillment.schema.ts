import { DeliveryStatus, DigitalStatus, PickupStatus } from '@prisma/client';
import * as yup from 'yup';

/**
 * Update Order Fulfillment Schema
 *
 * What updateOrderFulfillmentAction accepts (M29): the next sub-status of the
 * fulfillment's type, never its status — the server works that out from the
 * step. Which steps are allowed is resolveFulfillmentTransition's job.
 */
export const updateOrderFulfillmentSchema = yup.object({
  fulfillmentId: yup.string().required('errors.required'),
  pickupStatus: yup.mixed<PickupStatus>().oneOf(Object.values(PickupStatus)).optional(),
  deliveryStatus: yup.mixed<DeliveryStatus>().oneOf(Object.values(DeliveryStatus)).optional(),
  digitalStatus: yup.mixed<DigitalStatus>().oneOf(Object.values(DigitalStatus)).optional(),
  carrier: yup.string().trim().max(80).optional(),
  trackingNumber: yup.string().trim().max(120).optional(),
  confirmExpiredHandover: yup.boolean().optional(),
  confirmUnpaidHandover: yup.boolean().optional(),
  // Optional note on this move, e.g. why a delivery "volvió al local" (M29 resto)
  reason: yup.string().trim().max(500).optional(),
});
