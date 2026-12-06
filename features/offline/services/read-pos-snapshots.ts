import { readSnapshot } from '@/features/offline/data/offline-snapshots.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflinePosStoreData } from '@/features/offline/types/offline-storage.types'
import type { PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosStore, PosTopProduct } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * Reads of what the POS saved on the device (spec 4.6), for the moment the server does not answer. Every function
 * answers only what belongs to `ownerId` and has the current `schema` (`readSnapshot`), `null` when there is nothing
 * usable, and never throws. `storage` is injected by the tests (the IndexedDB one by default).
 */

/** The saved store data in the shape of the server's answer (`cashShift` is never saved: the shift hook has its own copy). */
function toPosStoreData(storeId: string, value: OfflinePosStoreData): PosStoreData | null {
  // Without branches or settings the POS cannot sell: that is the same as nothing saved.
  if (!value.branches || !value.checkoutSettings) {
    return null
  }

  return {
    storeId,
    branches: { ok: true, value: value.branches },
    checkoutSettings: { ok: true, value: value.checkoutSettings },
    nextSaleNumber: value.nextSaleNumber === null ? { ok: false } : { ok: true, value: value.nextSaleNumber },
  }
}

export interface PosStoreDataSnapshot {
  ownerId: string
  data: PosStoreData
  savedAt: string
}

/** The saved branches, settings and sale number of a store. */
export async function readPosStoreDataSnapshot(
  ownerId: string,
  storeId: string,
  storage?: OfflineStorage
): Promise<PosStoreDataSnapshot | null> {
  const record = await readSnapshot<OfflinePosStoreData>(OFFLINE_KEYS.posStoreData(storeId), ownerId, storage)

  if (!record) {
    return null
  }

  const data = toPosStoreData(storeId, record.value)

  return data ? { ownerId: record.ownerId, data, savedAt: record.savedAt } : null
}

export interface PosStartupSnapshot {
  ownerId: string
  stores: PosStore[]
  storesSavedAt: string
  /** The store the saved data is for: the remembered one when it has data, else the first that has. */
  storeId: string
  data: PosStoreData
  dataSavedAt: string
}

/** What `getPosStartupAction` would have answered: the saved stores and the data of the chosen one. */
export async function readPosStartupSnapshot(
  ownerId: string,
  rememberedStoreId: string | null,
  storage?: OfflineStorage
): Promise<PosStartupSnapshot | null> {
  const storesRecord = await readSnapshot<PosStore[]>(OFFLINE_KEYS.posStores, ownerId, storage)

  if (!storesRecord || !Array.isArray(storesRecord.value) || storesRecord.value.length === 0) {
    return null
  }

  const stores = storesRecord.value
  const remembered = stores.find((store) => store.id === rememberedStoreId)
  const candidates = remembered ? [remembered, ...stores.filter((store) => store.id !== remembered.id)] : stores

  for (const store of candidates) {
    const snapshot = await readPosStoreDataSnapshot(ownerId, store.id, storage)

    if (snapshot) {
      return {
        ownerId: snapshot.ownerId,
        stores,
        storesSavedAt: storesRecord.savedAt,
        storeId: store.id,
        data: snapshot.data,
        dataSavedAt: snapshot.savedAt,
      }
    }
  }

  return null
}

/** The saved enabled payment methods of a branch. */
export async function readPosMethodsSnapshot(
  ownerId: string,
  storeId: string,
  branchId: string,
  storage?: OfflineStorage
): Promise<{ rows: BranchPaymentMethodRow[]; savedAt: string } | null> {
  const record = await readSnapshot<BranchPaymentMethodRow[]>(OFFLINE_KEYS.posMethods(storeId, branchId), ownerId, storage)

  return record && Array.isArray(record.value) ? { rows: record.value, savedAt: record.savedAt } : null
}

/** The saved top products of a store. */
export async function readPosTopSnapshot(
  ownerId: string,
  storeId: string,
  storage?: OfflineStorage
): Promise<{ products: PosTopProduct[]; savedAt: string } | null> {
  const record = await readSnapshot<PosTopProduct[]>(OFFLINE_KEYS.posTop(storeId), ownerId, storage)

  return record && Array.isArray(record.value) ? { products: record.value, savedAt: record.savedAt } : null
}
