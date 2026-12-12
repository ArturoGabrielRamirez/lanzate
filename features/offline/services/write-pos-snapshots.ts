import { saveSnapshot } from '@/features/offline/data/offline-snapshots.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflinePosStoreData } from '@/features/offline/types/offline-storage.types'
import { isEpochCurrent } from '@/features/offline/utils/offline-lifecycle'
import type { PosStoreData } from '@/features/sales/types/pos-startup.types'
import type { PosStore, PosTopProduct } from '@/features/sales/types/pos.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * The "on the way" writes of the POS (spec 4.6): every time the server answers well, what it said is saved on the
 * device so the POS stays fresh even when nobody runs the preload. They are fire-and-forget (`void`), never throw,
 * and write **only if the epoch did not change** since `epoch` was captured (before the action was called): an
 * answer that comes back after a sign-out started or ended must not recreate `lanzate_offline` (spec 4.5).
 */

interface WriteContext {
  ownerId: string | null
  /** `captureOfflineEpoch()` taken before the action was called. */
  epoch: number
  storage?: OfflineStorage
}

async function writeIfCurrent(context: WriteContext, key: string, value: unknown): Promise<void> {
  if (!context.ownerId || !isEpochCurrent(context.epoch)) {
    return
  }

  try {
    await saveSnapshot(key, context.ownerId, value, context.storage)
  } catch (error) {
    console.warn('[offline] could not save', key, error)
  }
}

/** The answer of a store data request, only when branches and settings both came (a partial answer is not a copy). */
function toOfflineStoreData(data: PosStoreData): OfflinePosStoreData | null {
  if (!data.branches?.ok || !data.checkoutSettings?.ok) {
    return null
  }

  return {
    branches: data.branches.value,
    checkoutSettings: data.checkoutSettings.value,
    nextSaleNumber: data.nextSaleNumber?.ok ? data.nextSaleNumber.value : null,
  }
}

/** The startup answered: the list of stores and the chosen store's data. */
export async function savePosStartupSnapshot(
  context: WriteContext,
  answer: { stores: PosStore[]; storeId: string | null; data: PosStoreData | null }
): Promise<void> {
  await writeIfCurrent(context, OFFLINE_KEYS.posStores, answer.stores)

  if (answer.storeId && answer.data) {
    await savePosStoreDataSnapshot(context, answer.storeId, answer.data)
  }
}

export async function savePosStoreDataSnapshot(context: WriteContext, storeId: string, data: PosStoreData): Promise<void> {
  const value = toOfflineStoreData(data)

  if (value) {
    await writeIfCurrent(context, OFFLINE_KEYS.posStoreData(storeId), value)
  }
}

export async function savePosMethodsSnapshot(
  context: WriteContext,
  storeId: string,
  branchId: string,
  rows: BranchPaymentMethodRow[]
): Promise<void> {
  await writeIfCurrent(context, OFFLINE_KEYS.posMethods(storeId, branchId), rows)
}

export async function savePosTopSnapshot(context: WriteContext, storeId: string, products: PosTopProduct[]): Promise<void> {
  await writeIfCurrent(context, OFFLINE_KEYS.posTop(storeId), products)
}
