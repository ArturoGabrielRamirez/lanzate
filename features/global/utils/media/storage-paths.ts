import { nanoid } from 'nanoid'

import type { UploadType } from '@/features/global/types/media.types'

// ============================================================
// Bucket mapping
// ============================================================

const BUCKET_MAP: Record<UploadType, string> = {
  'user-avatar': 'avatars',
  'user-banner': 'banners',
  'product-image': 'product-images',
  'product-video': 'product-videos',
  'store-logo': 'store-logos',
  'store-banner': 'store-banners',
  'receipt': 'receipts',
  'payment-qr': 'payment-qr',
}

export function getBucket(uploadType: UploadType): string {
  return BUCKET_MAP[uploadType]
}

// ============================================================
// Path construction
// ============================================================

/**
 * Builds the storage path for a new file upload.
 *
 * Schema: `{entityId}/{timestamp}-{nanoid(8)}.{ext}`
 *
 * Examples:
 *   avatars/   → "user-abc123/1704067200000-a7f2c9e8.webp"
 *   product-images/ → "prod-xyz/1704067200000-b3e1d4f2.webp"
 *
 * Benefits:
 * - `list('{entityId}/')` lists all files for an entity without regex
 * - Timestamp prefix allows sorting by upload date
 * - nanoid(8) guarantees uniqueness without a content hash
 */
export function buildStoragePath(entityId: string, file: File): string {
  const timestamp = Date.now()
  const uid = nanoid(8)
  const ext = getFileExtension(file)
  return `${entityId}/${timestamp}-${uid}.${ext}`
}

/**
 * Returns the folder prefix for listing all files of an entity.
 * Use with: supabase.storage.from(bucket).list(getEntityPrefix(entityId))
 */
export function getEntityPrefix(entityId: string): string {
  return `${entityId}/`
}

// ============================================================
// File extension helpers
// ============================================================

function getFileExtension(file: File): string {
  // Prefer MIME type for accurate extension
  const mimeExtMap: Record<string, string> = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/svg+xml': 'svg',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  }

  if (mimeExtMap[file.type]) return mimeExtMap[file.type]

  // Fallback to original filename extension
  const parts = file.name.split('.')
  return parts.length > 1 ? parts.pop()!.toLowerCase() : 'jpg'
}

/**
 * Returns the preferred output extension for processed images.
 * WebP where supported, JPEG as fallback. Only call client-side.
 */
export function getOutputExtension(): string {
  if (typeof document === 'undefined') return 'jpg'
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  return canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'webp' : 'jpg'
}
