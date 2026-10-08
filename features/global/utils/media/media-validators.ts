import {
  GLOBAL_MEDIA_PROCESSING_MESSAGES,
  GLOBAL_MEDIA_VALIDATION_MESSAGES,
} from '@/features/global/constants'
import type { MessageValues } from '@/features/global/types'
import type { FileValidationOptions, UploadType } from '@/features/global/types/media.types'

export class MediaValidationError extends Error {
  values?: MessageValues

  constructor(message: string, values?: MessageValues) {
    super(message)
    this.name = 'MediaValidationError'
    this.values = values
  }
}

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/svg+xml',
]

const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm']

const VALID_UPLOAD_TYPES: UploadType[] = [
  'user-avatar',
  'user-banner',
  'product-image',
  'product-video',
  'store-logo',
  'store-banner',
  'receipt',
  'payment-qr',
]

export function assertValidUploadType(type: string): asserts type is UploadType {
  if (!VALID_UPLOAD_TYPES.includes(type as UploadType)) {
    throw new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.UPLOAD_TYPE_INVALID, {
      allowed: VALID_UPLOAD_TYPES.join(', '),
    })
  }
}

export function assertFileExists(file: File | null | undefined): asserts file is File {
  if (!file) throw new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.FILE_REQUIRED)
}

export function validateFileSize(file: File, maxFileSizeMB: number): void {
  const maxBytes = maxFileSizeMB * 1024 * 1024
  if (file.size <= maxBytes) return

  throw new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.FILE_TOO_LARGE, {
    maxMB: maxFileSizeMB,
    sizeMB: Number((file.size / 1024 / 1024).toFixed(1)),
  })
}

export function validateFileType(
  file: File,
  accept?: string[]
): { isVideo: boolean; isImage: boolean } {
  const allowedTypes = accept ?? [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES]
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type)
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type)

  if (allowedTypes.includes(file.type)) return { isImage, isVideo }

  const readableTypes = allowedTypes
    .map((t) => t.split('/')[1]?.toUpperCase())
    .filter(Boolean)
    .join(', ')

  throw new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.FILE_TYPE_INVALID, {
    types: readableTypes,
  })
}

export async function validateFileDimensions(
  file: File,
  options: Pick<FileValidationOptions, 'maxWidth' | 'maxHeight' | 'minWidth' | 'minHeight'>
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      const { width, height } = img

      if (options.minWidth && width < options.minWidth) {
        reject(
          new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.IMAGE_MIN_WIDTH, {
            minWidth: options.minWidth,
          })
        )
        return
      }

      if (options.minHeight && height < options.minHeight) {
        reject(
          new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.IMAGE_MIN_HEIGHT, {
            minHeight: options.minHeight,
          })
        )
        return
      }

      if (options.maxWidth && width > options.maxWidth * 3) {
        reject(
          new MediaValidationError(GLOBAL_MEDIA_VALIDATION_MESSAGES.IMAGE_TOO_LARGE, {
            width,
            maxWidth: options.maxWidth,
          })
        )
        return
      }

      resolve({ width, height })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new MediaValidationError(GLOBAL_MEDIA_PROCESSING_MESSAGES.IMAGE_READ_FAILED))
    }

    img.src = url
  })
}

export async function validateFile(file: File, options: FileValidationOptions): Promise<void> {
  assertFileExists(file)

  if (options.maxFileSizeMB) {
    validateFileSize(file, options.maxFileSizeMB)
  }

  const { isImage } = validateFileType(file, options.accept)

  if (!isImage) return

  if (!(options.maxWidth || options.maxHeight || options.minWidth || options.minHeight)) return

  await validateFileDimensions(file, {
    maxWidth: options.maxWidth,
    maxHeight: options.maxHeight,
    minWidth: options.minWidth,
    minHeight: options.minHeight,
  })
}

