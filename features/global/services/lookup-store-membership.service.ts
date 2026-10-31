import type { StoreMembershipLookup } from '@/features/global/types/media-ownership.types'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

/**
 * What the user is to the store `storeId` for the media actions. requireStoreAccessForAction throws
 * when the store is closed or the user is not part of it, which is "not a member" here.
 */
export const lookupStoreMembership: StoreMembershipLookup = async (storeId, userId) => {
  const store = await prisma.store.findUnique({ where: { id: storeId }, select: { id: true } })
  if (!store) return { exists: false }

  try {
    const { isOwner } = await requireStoreAccessForAction(storeId, userId)
    return { exists: true, isOwner, isMember: true }
  } catch {
    return { exists: true, isOwner: false, isMember: false }
  }
}
