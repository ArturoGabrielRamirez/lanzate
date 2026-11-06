import type { FulfillmentSubStatusField, FulfillmentTransition, FulfillmentTransitionRequest, FulfillmentTransitionState } from '@/features/sales/types/order-management.types'

import type { DeliveryStatus, DigitalStatus, FulfillmentStatus, FulfillmentType, PickupStatus } from '@prisma/client'


type SubStatus = DeliveryStatus | PickupStatus | DigitalStatus

/** The one sub-status field each type moves through. */
const SUB_STATUS_FIELD: Record<FulfillmentType, FulfillmentSubStatusField> = {
  PICKUP: 'pickupStatus',
  DELIVERY: 'deliveryStatus',
  DIGITAL: 'digitalStatus',
}

/**
 * A fulfillment created without a sub-status (a POS "pay later" or reserved
 * sale) is at the first step of its type.
 */
const INITIAL_SUB_STATUS: Record<FulfillmentType, SubStatus> = {
  PICKUP: 'IN_PREPARATION',
  DELIVERY: 'AWAITING_COURIER',
  DIGITAL: 'PENDING',
}

/**
 * Allowed steps (M29): type → current sub-status → next sub-status → the
 * fulfillment status it leaves. Anything missing is rejected — cancelling a
 * pickup or delivery, which goes through cancelling the order (it puts the
 * stock back). Two moves go backward on purpose:
 * - a delivery on its way can go back to "esperando envío" ("volvió al
 *   local", M29 resto) — back to PENDING, since AWAITING_COURIER is
 *   DELIVERY's first sub-status (same rule reopenedFulfillmentStatus uses);
 * - undoing a PICKED_UP/DELIVERED handover is NOT here: it needs a
 *   different permission, a mandatory reason and a 48h window, so it has
 *   its own service (undoOrderHandoverService) instead of going through
 *   resolveFulfillmentTransition — OPEN_STATUSES below still rejects a
 *   COMPLETED fulfillment for every ordinary move.
 *
 * DIGITAL has no "handed over" step beyond making it available — there's
 * nothing else to deliver — so PENDING → AVAILABLE leaves COMPLETED directly
 * (M29 resto, opción b): making it available is itself the terminal step.
 * OPEN_STATUSES below then rejects any further move on it, same as a
 * PICKED_UP pickup. "Revocar acceso" (AVAILABLE/DELIVERED → REVOKED) can't be
 * a row in this table once AVAILABLE is terminal — it needs its own service
 * (revokeDigitalAccessService) that acts on that COMPLETED state on purpose,
 * the same way undoOrderHandoverService does for PICKUP/DELIVERY, except
 * revoking does NOT reopen the order (a business decision, not an undo of a
 * mistake — see revoke-digital-access.service.ts).
 */
const TRANSITIONS: Record<FulfillmentType, Partial<Record<SubStatus, Partial<Record<SubStatus, FulfillmentStatus>>>>> = {
  PICKUP: {
    IN_PREPARATION: { READY_FOR_PICKUP: 'IN_PROGRESS', PICKED_UP: 'COMPLETED' },
    READY_FOR_PICKUP: { IN_PREPARATION: 'IN_PROGRESS', PICKED_UP: 'COMPLETED' },
  },
  DELIVERY: {
    AWAITING_COURIER: { IN_TRANSIT: 'IN_PROGRESS' },
    IN_TRANSIT: { ARRIVING: 'IN_PROGRESS', DELIVERED: 'COMPLETED', AWAITING_COURIER: 'PENDING' },
    ARRIVING: { DELIVERED: 'COMPLETED', AWAITING_COURIER: 'PENDING' },
  },
  DIGITAL: {
    PENDING: { AVAILABLE: 'COMPLETED' },
  },
}

/**
 * The status a fulfillment cancelled with its order goes back to when the order
 * is reopened (M23): cancelling only kept CANCELLED, but its sub-status still
 * says how far it got — at its first step it's PENDING, past it IN_PROGRESS.
 */
export function reopenedFulfillmentStatus(fulfillment: FulfillmentTransitionState): FulfillmentStatus {
  const current = fulfillment[SUB_STATUS_FIELD[fulfillment.type]]
  return current == null || current === INITIAL_SUB_STATUS[fulfillment.type] ? 'PENDING' : 'IN_PROGRESS'
}

/** Only these can be moved by hand: AWAITING_STOCK advances when it's paid. */
const OPEN_STATUSES: FulfillmentStatus[] = ['PENDING', 'IN_PROGRESS']

/**
 * Resolve Fulfillment Transition
 *
 * Checks the step the store asked for against the fulfillment as it is and
 * returns the status it leaves — the client never sends the status, so it
 * can't be out of step with the sub-status. Null when the step isn't allowed:
 * the fulfillment is closed, the field is another type's, or the table has no
 * such step.
 */
export function resolveFulfillmentTransition(
  current: FulfillmentTransitionState,
  request: FulfillmentTransitionRequest,
): FulfillmentTransition | null {
  if (!OPEN_STATUSES.includes(current.status)) return null

  const field = SUB_STATUS_FIELD[current.type]
  const requested = (['pickupStatus', 'deliveryStatus', 'digitalStatus'] as const).filter((key) => request[key] !== undefined)
  if (requested.length !== 1 || requested[0] !== field) return null

  const from = current[field] ?? INITIAL_SUB_STATUS[current.type]
  const to = request[field] as SubStatus
  const status = TRANSITIONS[current.type][from]?.[to]
  if (!status) return null

  return { field, from: current[field], to, status }
}
