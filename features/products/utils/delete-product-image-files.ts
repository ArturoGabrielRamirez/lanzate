import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action'

/**
 * Deletes product image files from the storage. A failure is only logged: the product is already
 * saved (or closed) and a file left behind is harmless.
 */
export async function deleteProductImageFiles(urls: string[]): Promise<void> {
  await Promise.all(
    urls.map((url) =>
      deleteMediaAction({ url, uploadType: 'product-image' }).catch((err) =>
        console.error('deleteProductImageFiles: delete error', err),
      ),
    ),
  )
}
