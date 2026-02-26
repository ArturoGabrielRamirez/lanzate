'use server'

import { requireAuth } from '@/features/auth/utils/require-auth'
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
    await requireAuth('Iniciá sesión para acceder a tus archivos')

    const bucket = getBucket(input.uploadType)
    if (!bucket) {
      return formatError(`Tipo de upload inválido: ${input.uploadType}`)
    }

    const supabase = await createClient()
    const prefix = getEntityPrefix(input.entityId)

    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      sortBy: { column: 'created_at', order: 'desc' },
    })

    if (error) {
      return formatError(`Error al listar archivos: ${error.message}`)
    }

    const urls = (data ?? []).map((file) => {
      const path = `${prefix}${file.name}`
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path)
      return urlData.publicUrl
    })

    return formatSuccess('Archivos listados exitosamente', {
      urls,
      count: urls.length,
    })
  })
}
