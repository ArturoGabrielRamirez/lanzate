/**
 * Extracts the file path (relative to the bucket root) from a Supabase public URL.
 *
 * Example:
 *   URL: "https://xxx.supabase.co/storage/v1/object/public/avatars/user-abc/1704067200000-a7f2c9e8.webp"
 *   bucket: "avatars"
 *   → returns "user-abc/1704067200000-a7f2c9e8.webp"
 *
 * Uses URL parsing instead of string splitting so it's robust against
 * Supabase changing URL structure.
 */
export function extractFilePathFromUrl(url: string, bucket: string): string | null {
  try {
    const pathname = new URL(url).pathname
    // Match everything after "/{bucket}/"
    const match = pathname.match(new RegExp(`/${escapeRegExp(bucket)}/(.+)$`))
    return match?.[1] ?? null
  } catch {
    return null
  }
}

/**
 * Extracts the entityId (subfolder) from a storage path.
 *
 * Example: "user-abc/1704067200000-a7f2c9e8.webp" → "user-abc"
 */
export function extractEntityIdFromPath(storagePath: string): string | null {
  const parts = storagePath.split('/')
  return parts.length >= 2 ? parts[0] : null
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
