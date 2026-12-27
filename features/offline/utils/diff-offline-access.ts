import type { OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'

export interface OfflineAccessDiff {
  lostStoreIds: string[]
  addedStoreIds: string[]
  lostCanSellStoreIds: string[]
  gainedCanSellStoreIds: string[]
}

export function diffOfflineAccess(
  previous: OfflineStoreAccess[],
  next: OfflineStoreAccess[]
): OfflineAccessDiff {
  const previousById = new Map(previous.map((store) => [store.id, store]))
  const nextById = new Map(next.map((store) => [store.id, store]))

  return {
    lostStoreIds: previous.filter((store) => !nextById.has(store.id)).map((store) => store.id),
    lostCanSellStoreIds: previous
      .filter((store) => nextById.get(store.id)?.canSell === false)
      .map((store) => store.id),
    gainedCanSellStoreIds: previous
      .filter((store) => store.canSell === false && nextById.get(store.id)?.canSell === true)
      .map((store) => store.id),
    addedStoreIds: next.filter((store) => !previousById.has(store.id)).map((store) => store.id),
  }
}
