import type { BranchFulfillmentOptions } from '@/features/sales/types/fulfillment.types'
import type { PosFulfillmentType } from '@/features/sales/types/order-creation.types'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { resolveFallbackMode } from '@/features/sales/utils/resolve-fallback-mode'

/**
 * The POS modes a branch offers. PICKUP at the POS's own branch is the counter
 * sale, which every branch can do whatever its "Retiro" switch says (M25) —
 * that switch is about orders picked up later. So PICKUP is always offered and
 * the POS is never blocked; DELIVERY follows the branch's "Envío".
 */
export function resolveBranchFulfillmentOptions(
  selectedBranch: Pick<PosBranch, 'supportsDelivery'> | null | undefined,
  defaultFulfillmentType: PosFulfillmentType = 'PICKUP',
  currentFulfillmentType?: PosFulfillmentType | null
): BranchFulfillmentOptions {
  const isDeliveryAllowed = selectedBranch ? selectedBranch.supportsDelivery === true : true
  const isPickupAllowed = true

  const allowedModes: PosFulfillmentType[] = []

  if (isPickupAllowed) {
    allowedModes.push('PICKUP')
  }

  if (isDeliveryAllowed) {
    allowedModes.push('DELIVERY')
  }

  const isBlocked = allowedModes.length === 0
  const effectiveDefaultMode = resolveFallbackMode(allowedModes, defaultFulfillmentType)
  const resolvedFulfillmentType =
    currentFulfillmentType && allowedModes.includes(currentFulfillmentType)
      ? currentFulfillmentType
      : effectiveDefaultMode

  return {
    allowedModes,
    effectiveDefaultMode,
    resolvedFulfillmentType,
    isDeliveryAllowed,
    isPickupAllowed,
    isBlocked,
  }
}
