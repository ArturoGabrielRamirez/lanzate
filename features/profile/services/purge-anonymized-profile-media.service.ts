/**
 * Purge Anonymized Profile Media Service
 *
 * Deletes the avatar/banner files of anonymized accounts from Supabase
 * Storage and clears the corresponding URL columns. The SQL anonymization
 * cron (anonymize_pending_deletions) only wipes text columns — it can't
 * call the Storage API — so the actual image files would otherwise stay
 * publicly reachable by URL forever, even after the owner's profile is
 * anonymized.
 *
 * The DB column is only cleared after the storage object is confirmed
 * deleted, so a transient Storage failure just gets retried on the next
 * run instead of silently losing the reference to an orphaned file.
 *
 * Mirrors forceCloseAbandonedStoresService / cancelAnonymizedSubscriptionsService:
 * one user's failure must not block the rest of the batch.
 *
 * Called only by the /api/profile/purge-anonymized-media cron endpoint —
 * never directly by a user-facing action.
 */

import { extractFilePathFromUrl } from '@/features/global/utils/media/extract-file-path';
import { getBucket } from '@/features/global/utils/media/storage-paths';
import { clearUserProfileMediaData } from '@/features/profile/data/clear-user-profile-media.data';
import { getAnonymizedUsersWithMediaData } from '@/features/profile/data/get-anonymized-users-with-media.data';
import { supabaseAdmin } from '@/lib/supabase/admin';

export interface PurgeAnonymizedProfileMediaResult {
  purgedCount: number;
  purgedUserIds: string[];
  failedUserIds: string[];
}

async function deleteStorageFile(url: string, uploadType: 'user-avatar' | 'user-banner'): Promise<void> {
  const bucket = getBucket(uploadType);
  const storagePath = extractFilePathFromUrl(url, bucket);
  if (!storagePath) return;

  const { error } = await supabaseAdmin.storage.from(bucket).remove([storagePath]);
  if (error) throw new Error(`Failed to delete ${bucket}/${storagePath}: ${error.message}`);
}

export async function purgeAnonymizedProfileMediaService(): Promise<PurgeAnonymizedProfileMediaResult> {
  const candidates = await getAnonymizedUsersWithMediaData();

  const purgedUserIds: string[] = [];
  const failedUserIds: string[] = [];

  for (const user of candidates) {
    try {
      if (user.avatarUrl) await deleteStorageFile(user.avatarUrl, 'user-avatar');
      if (user.bannerUrl) await deleteStorageFile(user.bannerUrl, 'user-banner');

      await clearUserProfileMediaData(user.id);
      purgedUserIds.push(user.id);
    } catch (error) {
      failedUserIds.push(user.id);
      console.error(
        `[purgeAnonymizedProfileMediaService] Failed to purge media for user ${user.id}:`,
        error
      );
    }
  }

  return {
    purgedCount: purgedUserIds.length,
    purgedUserIds,
    failedUserIds,
  };
}
