/**
 * Delete Store Service
 *
 * Business logic for deleting a store with ownership verification.
 * - Verifies the store exists
 * - Verifies the user owns the store
 * - Deletes the store record
 * - Cleans up store images from Supabase Storage (fire-and-forget)
 *
 * @param storeId - The ID of the store to delete
 * @param userId - The ID of the user requesting deletion
 * @throws Error if store not found or user is not the owner
 *
 * @example
 * await deleteStoreService('store-id-123', 'user-id-456');
 */

import { extractFilePathFromUrl } from '@/features/global/utils/media/extract-file-path';
import { getBucket } from '@/features/global/utils/media/storage-paths';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { deleteStoreData } from '@/features/stores/data/delete-store.data';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { createClient } from '@/lib/supabase/server';

import type { Store } from '@prisma/client';

/**
 * Deletes store images (coverImage and logoUrl) from Supabase Storage.
 *
 * This is a best-effort cleanup — storage errors are logged but do not
 * affect the store deletion flow. Always call after `deleteStoreData`.
 *
 * @param store - The store record whose images should be removed
 */
async function deleteStoreImages(store: Store): Promise<void> {
  const imagesToDelete: Array<{ url: string; uploadType: 'store-banner' | 'store-logo' }> = [];

  if (store.coverImage) {
    imagesToDelete.push({ url: store.coverImage, uploadType: 'store-banner' });
  }

  if (store.logoUrl) {
    imagesToDelete.push({ url: store.logoUrl, uploadType: 'store-logo' });
  }

  if (imagesToDelete.length === 0) return;

  const supabase = await createClient();

  for (const { url, uploadType } of imagesToDelete) {
    try {
      const bucket = getBucket(uploadType);
      const storagePath = extractFilePathFromUrl(url, bucket);

      if (!storagePath) {
        console.error(`[deleteStoreImages] Could not extract path from URL: ${url}`);
        continue;
      }

      const { error } = await supabase.storage.from(bucket).remove([storagePath]);

      if (error) {
        console.error(`[deleteStoreImages] Failed to delete ${uploadType} from storage:`, error.message);
      }
    } catch (e) {
      console.error(`[deleteStoreImages] Unexpected error deleting ${uploadType}:`, e);
    }
  }
}

export async function deleteStoreService(
  storeId: string,
  userId: string
): Promise<{ subdomain: string }> {
  // Verify store exists and user is the owner
  const store = await getOwnedStoreByIdData(storeId, userId);

  if (!store) {
    throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  }

  // Delete the store record first — this is the critical operation
  await deleteStoreData(storeId);

  // Fire-and-forget: clean up store images from Supabase Storage
  // Storage cleanup errors must never block or rollback the deletion
  void deleteStoreImages(store).catch((e) => {
    console.error('[deleteStoreService] Storage cleanup error:', e);
  });

  return { subdomain: store.subdomain };
}
