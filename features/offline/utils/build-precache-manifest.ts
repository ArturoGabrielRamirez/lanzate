import { PRECACHE_EXTENSIONS, PRECACHE_MAX_FILE_BYTES } from '@/features/offline/constants/offline.constants'

export interface PrecacheFile {
  /** Path relative to `.next/static`, with `/` separators (`chunks/abc.js`). */
  path: string
  size: number
}

/**
 * The list of static files the service worker saves at install time: only the useful extensions, no source maps,
 * nothing above the size cap, every path segment URL-encoded (`[turbopack]` and spaces), prefixed with
 * `/_next/static/`. Sorted so two builds of the same files give the same list.
 */
export function buildPrecacheManifest(files: readonly PrecacheFile[]): string[] {
  const urls = files
    .filter((file) => {
      const lower = file.path.toLowerCase()

      if (lower.endsWith('.map')) {
        return false
      }

      if (file.size > PRECACHE_MAX_FILE_BYTES) {
        return false
      }

      return PRECACHE_EXTENSIONS.some((extension) => lower.endsWith(extension))
    })
    .map((file) => `/_next/static/${file.path.split('/').map(encodeURIComponent).join('/')}`)

  return [...new Set(urls)].sort()
}
