import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action'
import type { UnsavedMediaFile } from '@/features/global/types/unsaved-media.types'

/**
 * Deletes files from the storage. A failure is only logged: whoever calls this is cleaning up
 * after a form that was closed, and a file left behind is harmless.
 */
export async function deleteMediaFiles(files: UnsavedMediaFile[]): Promise<void> {
  await Promise.all(
    files.map(({ url, uploadType }) =>
      deleteMediaAction({ url, uploadType }).catch((err) =>
        console.error('deleteMediaFiles: delete error', err),
      ),
    ),
  )
}
