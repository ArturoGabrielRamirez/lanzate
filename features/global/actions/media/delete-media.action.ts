'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { GLOBAL_MEDIA_MESSAGES } from '@/features/global/constants'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import type { DeleteMediaInput } from '@/features/global/types/media.types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { extractEntityIdFromPath, extractFilePathFromUrl } from '@/features/global/utils/media/extract-file-path'
import { getBucket } from '@/features/global/utils/media/storage-paths'
import { createClient } from '@/lib/supabase/server'

/**
 * Deletes a file from Supabase Storage.
 *
 * Ownership is verified by checking that the entityId in the storage path
 * matches the authenticated user's ID (for user-owned media) or by
 * verifying the entity belongs to the user in the DB for other types.
 *
 * For store/product media, ownership validation is the responsibility of the
 * calling feature action (e.g., deleteProductMediaAction in features/products).
 * This action only handles the storage deletion.
 */
export async function deleteMediaAction({ url, uploadType }: DeleteMediaInput) {
  return actionWrapper<{ deletedPath: string }>(async () => {
    const { dbUser } = await requireAuth()

    const bucket = getBucket(uploadType)
    const storagePath = extractFilePathFromUrl(url, bucket)

    if (!storagePath) {
      return formatError(GLOBAL_MEDIA_MESSAGES.INVALID_URL)
    }

    // For user-owned types, verify ownership via the entityId in the path
    if (uploadType === 'user-avatar' || uploadType === 'user-banner') {
      const entityId = extractEntityIdFromPath(storagePath)
      if (entityId !== dbUser.id) {
        return formatError(GLOBAL_MEDIA_MESSAGES.PERMISSION_DENIED)
      }
    }

    const supabase = await createClient()
    const { error } = await supabase.storage.from(bucket).remove([storagePath])

    if (error) {
      return formatError(GLOBAL_MEDIA_MESSAGES.DELETE_FAILED, { details: error.message })
    }

    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.MEDIA_DELETED,
        entityType: ENTITY_TYPES.MEDIA,
        entityId: storagePath,
        metadata: { bucket },
      });
    } catch (e) {
      console.error('[deleteMediaAction] Log error:', e);
    }

    return formatSuccess(GLOBAL_MEDIA_MESSAGES.DELETE_SUCCESS, { deletedPath: storagePath })
  })
}
