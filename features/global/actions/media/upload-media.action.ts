'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { GLOBAL_MEDIA_MESSAGES } from '@/features/global/constants'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { MEDIA_CACHE_CONTROL } from '@/features/global/constants/media.constants'
import type { UploadMediaInput, UploadMediaResult } from '@/features/global/types/media.types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { fireLog } from '@/features/global/utils/fire-log'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { canManageMedia } from '@/features/global/utils/media/can-manage-media'
import { buildStoragePath, getBucket } from '@/features/global/utils/media/storage-paths'
import { lookupMediaFolderMembership } from '@/features/global/services/lookup-media-folder-membership.service'
import { createClient } from '@/lib/supabase/server'

/**
 * Uploads a file to Supabase Storage using the new hierarchical naming scheme.
 *
 * Path schema: `{entityId}/{timestamp}-{nanoid(8)}.{ext}`
 * This allows listing all files for an entity via `list('{entityId}/')` without regex.
 *
 * The file is received as a FormData blob because Files cannot be serialized
 * across server action boundaries in Next.js.
 */
export async function uploadMediaAction(formData: FormData) {
  return actionWrapper<UploadMediaResult>(async () => {
    const { dbUser } = await requireAuth()

    const file = formData.get('file') as File | null
    const uploadType = formData.get('uploadType') as string | null
    const entityId = formData.get('entityId') as string | null

    if (!file || !uploadType || !entityId) {
      console.error('[uploadMediaAction] Missing params:', { hasFile: !!file, uploadType, entityId })
      return formatError(GLOBAL_MEDIA_MESSAGES.MISSING_PARAMS)
    }

    // Validate that uploadType is known
    const bucket = getBucket(uploadType as UploadMediaInput['uploadType'])
    if (!bucket) {
      console.error('[uploadMediaAction] Invalid uploadType:', uploadType)
      return formatError(GLOBAL_MEDIA_MESSAGES.INVALID_UPLOAD_TYPE, { uploadType })
    }

    if (!(await canManageMedia(uploadType as UploadMediaInput['uploadType'], entityId, dbUser.id, lookupMediaFolderMembership))) {
      return formatError(GLOBAL_MEDIA_MESSAGES.PERMISSION_DENIED)
    }

    const storagePath = buildStoragePath(entityId, file)
    console.log('[uploadMediaAction] Uploading to Supabase:', { bucket, storagePath, fileSize: file.size, fileType: file.type })

    const supabase = await createClient()
    const { error } = await supabase.storage.from(bucket).upload(storagePath, file, {
      cacheControl: MEDIA_CACHE_CONTROL,
      upsert: false,
    })

    if (error) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      console.error('[uploadMediaAction] Supabase storage error:', { message: error.message, name: error.name, cause: (error as any).cause })
      return formatError(GLOBAL_MEDIA_MESSAGES.UPLOAD_FAILED, { details: error.message })
    }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(storagePath)

    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.MEDIA_UPLOADED,
      entityType: ENTITY_TYPES.MEDIA,
      entityId: storagePath,
      metadata: { bucket, entityId },
    });

    return formatSuccess(GLOBAL_MEDIA_MESSAGES.UPLOAD_SUCCESS, {
      url: urlData.publicUrl,
      path: storagePath,
      bucket,
    })
  })
}
