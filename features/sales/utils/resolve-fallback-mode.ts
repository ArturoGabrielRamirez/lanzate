import type { PosFulfillmentType } from '@/features/sales/types/order-creation.types'

export function resolveFallbackMode(
  allowedModes: PosFulfillmentType[],
  preferredMode: PosFulfillmentType
): PosFulfillmentType {
  if (allowedModes.includes(preferredMode)) {
    return preferredMode
  }

  return allowedModes[0] ?? preferredMode
}
