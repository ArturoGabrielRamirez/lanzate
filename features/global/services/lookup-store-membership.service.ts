import type { StoreMembershipLookup } from '@/features/global/types/media-ownership.types'
import { storeExistsData } from '@/features/stores/data/store-exists.data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * What the user is to the store `storeId` for the media actions. requireStoreAccessForAction throws
 * when the store is closed or the user is not part of it, which is "not a member" here.
 */
export const lookupStoreMembership: StoreMembershipLookup = async (storeId, userId) => {
  if (!(await storeExistsData(storeId))) return { exists: false }

  try {
    const { isOwner } = await requireStoreAccessForAction(storeId, userId)
    return { exists: true, isOwner, isMember: true }
  } catch {
    return { exists: true, isOwner: false, isMember: false }
  }
}
