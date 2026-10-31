import type { MEDIA_OWNERSHIP_RULES } from '@/features/global/constants/media.constants'

export type MediaOwnershipRule = (typeof MEDIA_OWNERSHIP_RULES)[keyof typeof MEDIA_OWNERSHIP_RULES]

/** What a user is to the store that owns the folder of a file (the folder is a store id or a product id). */
export type StoreMembership =
  /** Neither a store nor a product has that id: the folder was made before the store (store creation form). */
  | { exists: false }
  | { exists: true; isOwner: boolean; isMember: boolean }

export type StoreMembershipLookup = (folderId: string, userId: string) => Promise<StoreMembership>
