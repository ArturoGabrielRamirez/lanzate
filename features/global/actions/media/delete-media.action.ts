'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { GLOBAL_MEDIA_MESSAGES } from '@/features/global/constants'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { lookupMediaFolderMembership } from '@/features/global/services/lookup-media-folder-membership.service'
import type { DeleteMediaInput } from '@/features/global/types/media.types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { fireLog } from '@/features/global/utils/fire-log'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { canManageMedia } from '@/features/global/utils/media/can-manage-media'
import { extractEntityIdFromPath, extractFilePathFromUrl } from '@/features/global/utils/media/extract-file-path'
import { getBucket } from '@/features/global/utils/media/storage-paths'
import { createClient } from '@/lib/supabase/server'

/**
 * Deletes a file from Supabase Storage.
 *
 * Ownership is verified from the entityId in the storage path.
 *
 * The rule of each type is in MEDIA_OWNERSHIP_RULES (canManageMedia): user files must be the
 * user's own, product files need access to the store, and logo and banner need its owner.
 */
export async function deleteMediaAction({ url, uploadType }: DeleteMediaInput) {
  return actionWrapper<{ deletedPath: string }>(async () => {
    const { dbUser } = await requireAuth()

    const bucket = getBucket(uploadType)
    const storagePath = extractFilePathFromUrl(url, bucket)

    if (!storagePath) {
      return formatError(GLOBAL_MEDIA_MESSAGES.INVALID_URL)
    }

    // The first folder of the path is the id of whoever owns the file (the user or the store)
    const entityId = extractEntityIdFromPath(storagePath)
    if (!(await canManageMedia(uploadType, entityId, dbUser.id, lookupMediaFolderMembership))) {
      return formatError(GLOBAL_MEDIA_MESSAGES.PERMISSION_DENIED)
    }

    const supabase = await createClient()
    const { error } = await supabase.storage.from(bucket).remove([storagePath])

    if (error) {
      return formatError(GLOBAL_MEDIA_MESSAGES.DELETE_FAILED, { details: error.message })
    }

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.MEDIA_DELETED,
      entityType: ENTITY_TYPES.MEDIA,
      entityId: storagePath,
      metadata: { bucket },
    });

    return formatSuccess(GLOBAL_MEDIA_MESSAGES.DELETE_SUCCESS, { deletedPath: storagePath })
  })
}
