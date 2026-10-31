import type { StoreMembershipLookup } from '@/features/global/types/media-ownership.types'
import { getProductStoreIdData } from '@/features/products/data/get-product-store-id.data'
import { storeExistsData } from '@/features/stores/data/store-exists.data'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'

/**
 * What the user is to the store that owns the media folder `folderId`.
 *
 * The first folder of a storage path is a store id (store files, and the product images of the
 * create form) or a product id (the product images of the edit form), so a folder that is not a
 * store is resolved as a product and the check is made against the store of that product. A folder
 * that is neither comes back as `exists: false`.
 *
 * requireStoreAccessForAction throws when the store is closed or the user is not part of it, which
 * is "not a member" here.
 */
export const lookupMediaFolderMembership: StoreMembershipLookup = async (folderId, userId) => {
  const storeId = (await storeExistsData(folderId)) ? folderId : await getProductStoreIdData(folderId)
  if (!storeId) return { exists: false }

  try {
    const { isOwner } = await requireStoreAccessForAction(storeId, userId)
    return { exists: true, isOwner, isMember: true }
  } catch {
    return { exists: true, isOwner: false, isMember: false }
  }
}
