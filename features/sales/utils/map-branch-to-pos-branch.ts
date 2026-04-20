import type { PosBranch } from '@/features/sales/types/pos.types'
import type { Branch } from '@/features/stores/types/branch'

export function mapBranchToPosBranch(branch: Branch): PosBranch {
  return {
    id: branch.id,
    name: branch.name,
    isMain: branch.isMain,
    supportsDelivery: branch.supportsDelivery,
    supportsPickup: branch.supportsPickup,
  }
}