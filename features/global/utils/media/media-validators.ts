import type { FileValidationOptions, UploadType } from '@/features/global/types/media.types'

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MediaValidationError'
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
]

export function assertValidUploadType(type: string): asserts type is UploadType {
  if (!VALID_UPLOAD_TYPES.includes(type as UploadType)) {
    throw new MediaValidationError(
      `Tipo de subida inválido. Debe ser uno de: ${VALID_UPLOAD_TYPES.join(', ')}`
    )
  }
}

export function assertFileExists(file: File | null | undefined): asserts file is File {
  if (!file) throw new MediaValidationError('No se proporcionó ningún archivo')
}

export function validateFileSize(file: File, maxFileSizeMB: number): void {
  const maxBytes = maxFileSizeMB * 1024 * 1024
  if (file.size > maxBytes) {
    throw new MediaValidationError(
      `El archivo supera el límite de ${maxFileSizeMB}MB. Tamaño actual: ${(file.size / 1024 / 1024).toFixed(1)}MB`
    )
  }
}

export function validateFileType(file: File, accept?: string[]): { isVideo: boolean; isImage: boolean } {
  const allowedTypes = accept ?? [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES]
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type)
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type)

  if (!allowedTypes.includes(file.type)) {
    const readableTypes = allowedTypes
      .map((t) => t.split('/')[1]?.toUpperCase())
      .filter(Boolean)
      .join(', ')
    throw new MediaValidationError(`Tipo de archivo no permitido. Formatos aceptados: ${readableTypes}`)
  }

  return { isImage, isVideo }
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
        reject(new MediaValidationError(`La imagen debe tener al menos ${options.minWidth}px de ancho`))
        return
      }
      if (options.minHeight && height < options.minHeight) {
        reject(new MediaValidationError(`La imagen debe tener al menos ${options.minHeight}px de alto`))
        return
      }
      if (options.maxWidth && width > options.maxWidth * 3) {
        // Solo alertamos si es extremadamente grande (3x el max)
        reject(new MediaValidationError(`La imagen es demasiado grande (${width}px). Máximo recomendado: ${options.maxWidth}px`))
        return
      }

      resolve({ width, height })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new MediaValidationError('No se pudo leer la imagen'))
    }

    img.src = url
  })
}

export async function validateFile(
  file: File,
  options: FileValidationOptions
): Promise<void> {
  assertFileExists(file)

  if (options.maxFileSizeMB) {
    validateFileSize(file, options.maxFileSizeMB)
  }

  const { isImage } = validateFileType(file, options.accept)

  if (isImage && (options.maxWidth || options.maxHeight || options.minWidth || options.minHeight)) {
    await validateFileDimensions(file, {
      maxWidth: options.maxWidth,
      maxHeight: options.maxHeight,
      minWidth: options.minWidth,
      minHeight: options.minHeight,
    })
  }
}
