import { loadPosStoreSections, resolvePosStoreAccess } from '@/features/sales/services/get-pos-store-data.service'
import type { GetPosStartupServiceInput, PosStartup } from '@/features/sales/types/pos-startup.types'
import { pickPosStore } from '@/features/sales/utils/pos-store-memory'
import { getUserPosStoresService } from '@/features/stores/services/get-user-pos-stores.service'

/**
 * Get POS Startup Service
 *
 * What the POS needs to open in one answer: the person's stores and, for the chosen
 * one, its branches, cash shift, checkout settings and next sale number. The store
 * list is the access control: a store that is not in it is never chosen.
 *
 * A store of the list can still refuse access (`findUserPosStoresData` does not filter
 * `isEnabled`, so an employee sees a disabled store), so the candidate from
 * `pickPosStore` is tried first and then the rest, in list order. If none gives access,
 * `dataError` is set and the person can switch store from the selector. A failure that is
 * not an access error is rethrown by `resolvePosStoreAccess` and fails the whole action.
 */
export async function getPosStartupService({
  userId,
  rememberedStoreId,
  localShiftReference,
}: GetPosStartupServiceInput): Promise<PosStartup> {
  const stores = await getUserPosStoresService(userId)

  const candidate = pickPosStore({ stores, currentStoreId: null, rememberedStoreId })
  if (!candidate) return { stores: [], storeId: null, data: null }

  const ordered = [candidate, ...stores.filter((store) => store.id !== candidate.id)]

  for (const store of ordered) {
    const accessContext = await resolvePosStoreAccess(store.id, userId)
    if (!accessContext) continue

    // The device-local shift belongs to the remembered store only.
    const reference = store.id === rememberedStoreId ? localShiftReference : null
    const data = await loadPosStoreSections(accessContext, userId, undefined, reference)
    return { stores, storeId: store.id, data }
  }

  return { stores, storeId: candidate.id, data: null, dataError: true }
}
