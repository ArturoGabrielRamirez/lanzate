import type { OfflineSessionData, OfflineStoreAccess } from '@/features/offline/types/offline-storage.types'
import { resolvePosStoreAccess } from '@/features/sales/services/get-pos-store-data.service'
import { findUserPosStoresData } from '@/features/stores/data/find-user-pos-stores.data'

/**
 * Get Offline Session Service
 *
 * Who the person is and which stores they can enter, to be saved on the device and revalidated when the network
 * returns. The list is the one the POS uses (owned stores, or stores where they are an active employee with
 * `can_create_orders`). Each store gets `canSell` from `resolvePosStoreAccess` (null = no access). Every store of the
 * list is returned with `canSell` computed the same way; the cap of `OFFLINE_MAX_PRELOAD_STORES` stores to preload
 * is applied by the preload, not here. Read only.
 *
 * @param params.dbUserId - Database id of the person (the `ownerId` of the stores they own)
 * @param params.authUserId - Supabase auth user id (what the queue uses as `userId`)
 */
export async function getOfflineSessionService(params: {
  dbUserId: string
  authUserId: string
  email: string
}): Promise<OfflineSessionData> {
  const { dbUserId, authUserId, email } = params

  const stores = await findUserPosStoresData(dbUserId)

  const accessible: OfflineStoreAccess[] = await Promise.all(
    stores.map(async (store) => ({
      id: store.id,
      subdomain: store.subdomain,
      name: store.name,
      role: store.ownerId === dbUserId ? ('OWNER' as const) : ('EMPLOYEE' as const),
      canSell: (await resolvePosStoreAccess(store.id, dbUserId)) !== null,
    })),
  )

  return { ownerId: authUserId, email, stores: accessible, generatedAt: new Date().toISOString() }
}
