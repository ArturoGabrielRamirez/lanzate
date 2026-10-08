import type { PosBranch } from '@/features/sales/types/pos.types'
import type { SerializedBranch } from '@/features/stores/types/branch'

export function mapBranchToPosBranch(branch: SerializedBranch): PosBranch {
  return {
    id: branch.id,
    name: branch.name,
    isMain: branch.isMain,
    supportsDelivery: branch.supportsDelivery,
    supportsPickup: branch.supportsPickup,
  }
}