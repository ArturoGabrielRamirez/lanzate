import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action'
import type { UploadType } from '@/features/global/types/media.types'
import { isOwnStorageUrl } from '@/features/global/utils/media/is-own-storage-url'

/**
 * Deletes the logo or cover a store had before a new one was saved, so the storage does not fill
 * with files nothing points to. Called only once the store already points to the new file; a
 * failure is only logged, the store is fine either way.
 */
export async function deleteReplacedStoreImage(
  previousUrl: string | null | undefined,
  newUrl: string,
  uploadType: Extract<UploadType, 'store-logo' | 'store-banner'>,
): Promise<void> {
  if (!previousUrl || previousUrl === newUrl || !isOwnStorageUrl(previousUrl)) return

  const result = await deleteMediaAction({ url: previousUrl, uploadType })
  if (result.hasError) console.error('deleteReplacedStoreImage: the previous file was not deleted', result.message)
}
