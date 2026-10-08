'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
import { GLOBAL_MEDIA_MESSAGES } from '@/features/global/constants'
import type {
  GetUserMediaInput,
  GetUserMediaResult,
} from '@/features/global/types/media.types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatError, formatSuccess } from '@/features/global/utils/format-response'
import { getBucket, getEntityPrefix } from '@/features/global/utils/media/storage-paths'
import { createClient } from '@/lib/supabase/server'

/**
 * Lists all uploaded files for an entity from Supabase Storage.
 *
 * Uses the hierarchical path scheme: `{entityId}/{timestamp}-{nanoid}.{ext}`
 * Listing is done with `list('{entityId}/')` — no regex required.
 *
 * @example
 * // List all product images for store "store-abc"
 * await getUserMediaAction({ uploadType: 'product-image', entityId: 'store-abc' })
 */
export async function getUserMediaAction(input: GetUserMediaInput) {
  return actionWrapper<GetUserMediaResult>(async () => {
    await requireAuth()

    const bucket = getBucket(input.uploadType)
    if (!bucket) {
      return formatError(GLOBAL_MEDIA_MESSAGES.INVALID_UPLOAD_TYPE, {
        uploadType: input.uploadType,
      })
    }

    const supabase = await createClient()
    const prefix = getEntityPrefix(input.entityId)

    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      sortBy: { column: 'created_at', order: 'desc' },
    })

    if (error) {
      return formatError(GLOBAL_MEDIA_MESSAGES.LIST_FAILED, { details: error.message })
    }

    const urls = (data ?? []).map((file) => {
      const path = `${prefix}${file.name}`
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path)
      return urlData.publicUrl
    })

    return formatSuccess(GLOBAL_MEDIA_MESSAGES.LIST_SUCCESS, {
      urls,
      count: urls.length,
    })
  })
}
