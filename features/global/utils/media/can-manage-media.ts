import { MEDIA_OWNERSHIP_RULES } from '@/features/global/constants/media.constants'
import type { StoreMembershipLookup } from '@/features/global/types/media-ownership.types'
import type { UploadType } from '@/features/global/types/media.types'

/**
 * Whether the user may upload files to, or delete files from, the folder `entityId` of the bucket
 * of `uploadType`. The rule of each type is in MEDIA_OWNERSHIP_RULES.
 *
 * The store lookup is passed in so this stays a plain function that is easy to test.
 */
export async function canManageMedia(
  uploadType: UploadType,
  entityId: string | null,
  userId: string,
  lookupStore: StoreMembershipLookup,
): Promise<boolean> {
  const rule = MEDIA_OWNERSHIP_RULES[uploadType]
  if (!rule) return false
  if (rule === 'unchecked') return true
  if (!entityId) return false
  if (rule === 'user') return entityId === userId

  const membership = await lookupStore(entityId, userId)

  // A folder that is not a store yet: the store creation form uploads the logo and the banner
  // before the store exists. Product files always belong to an existing store.
  if (!membership.exists) return rule === 'store-owner'

  return rule === 'store' ? membership.isMember : membership.isOwner
}
