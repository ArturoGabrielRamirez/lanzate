const PUBLIC_STORAGE_PATH = '/storage/v1/object/public/'

/**
 * Whether `url` is a public file of our own Supabase storage: the only kind that can be downloaded
 * from the browser to edit (other hosts, like the product photos found by barcode, refuse it with
 * CORS) and the only kind there is something to delete for.
 */
export function isOwnStorageUrl(url: string, supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  if (!supabaseUrl) return false

  try {
    const target = new URL(url)
    return target.origin === new URL(supabaseUrl).origin && target.pathname.startsWith(PUBLIC_STORAGE_PATH)
  } catch {
    return false
  }
}
