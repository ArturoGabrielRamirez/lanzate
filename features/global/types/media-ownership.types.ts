import type { MEDIA_OWNERSHIP_RULES } from '@/features/global/constants/media.constants'

export type MediaOwnershipRule = (typeof MEDIA_OWNERSHIP_RULES)[keyof typeof MEDIA_OWNERSHIP_RULES]

/** What a user is to the store whose id is the folder of a file. */
export type StoreMembership =
  /** No store has that id: the folder was made before the store (store creation form). */
  | { exists: false }
  | { exists: true; isOwner: boolean; isMember: boolean }

export type StoreMembershipLookup = (storeId: string, userId: string) => Promise<StoreMembership>
