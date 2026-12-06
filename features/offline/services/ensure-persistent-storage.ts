import { readSnapshot, saveSnapshot } from '@/features/offline/data/offline-snapshots.data'
import type { OfflineStorage } from '@/features/offline/types/offline-storage-port.types'
import { OFFLINE_KEYS } from '@/features/offline/types/offline-storage.types'
import type { OfflineStoragePersistence } from '@/features/offline/types/offline-storage.types'

/** The part of `navigator.storage` that is used. */
export interface PersistentStorageManager {
  persist?: () => Promise<boolean>
  persisted?: () => Promise<boolean>
}

/**
 * Asks the browser not to evict what the device saved (`navigator.storage.persist()`), **once** per person: the
 * answer is saved (`storage:persist`, `persisted` and `askedAt`) and, when it exists, nothing is asked again (Firefox
 * shows a prompt, Chrome decides by itself, Safari only helps for an installed app). Meant to run before the first
 * big save. Never throws; a failure leaves no record, so the next start asks again.
 */
export async function ensurePersistentStorage(
  ownerId: string,
  storage: OfflineStorage,
  manager: PersistentStorageManager | undefined = typeof navigator === 'undefined' ? undefined : navigator.storage,
  now: () => Date = () => new Date()
): Promise<OfflineStoragePersistence | null> {
  try {
    const previous = await readSnapshot<OfflineStoragePersistence>(OFFLINE_KEYS.storagePersist, ownerId, storage)

    if (previous) {
      return previous.value
    }

    let persisted = false

    if (manager?.persist) {
      persisted = manager.persisted ? await manager.persisted() : false

      if (!persisted) {
        persisted = await manager.persist()
      }
    }

    const record: OfflineStoragePersistence = { persisted, askedAt: now().toISOString() }

    await saveSnapshot(OFFLINE_KEYS.storagePersist, ownerId, record, storage)

    return record
  } catch (error) {
    console.warn('[offline] could not ask for persistent storage', error)

    return null
  }
}
