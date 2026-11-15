import { getBucket } from '@/features/global/utils/media/storage-paths';

const PUBLIC_STORAGE_PATH = '/storage/v1/object/public/';

/**
 * Whether `url` is a receipt photo of this store (stage 18, spec §4.15): an
 * https URL of our own Supabase project (`NEXT_PUBLIC_SUPABASE_URL`, read like
 * `isOwnStorageUrl` does) under
 * `/storage/v1/object/public/receipts/<storeId>/`, which is where `MediaField`
 * uploads it (`entityId = storeId`). Keeps an off-drawer expense from pointing
 * at another store's receipt, at another bucket or at any other host (which
 * `next/image` would refuse to show).
 *
 * The URL is parsed first, so `..` segments are resolved before the prefix is
 * compared and can't climb out of the store's folder.
 */
export function isStoreReceiptUrl(
  url: string,
  storeId: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  if (!supabaseUrl || !storeId) return false;

  try {
    const target = new URL(url);
    const project = new URL(supabaseUrl);
    const prefix = `${PUBLIC_STORAGE_PATH}${getBucket('receipt')}/${storeId}/`;
    return (
      target.protocol === 'https:' &&
      target.origin === project.origin &&
      target.pathname.startsWith(prefix) &&
      target.pathname.length > prefix.length
    );
  } catch {
    return false;
  }
}
