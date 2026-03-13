/**
 * Image processing utilities using the Canvas API.
 * All functions run client-side only.
 */

import { GLOBAL_MEDIA_PROCESSING_MESSAGES } from '@/features/global/constants'

export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.width, height: img.height })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.IMAGE_READ_FAILED))
    }
    img.src = url
  })
}

export function calculateDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  let w = width
  let h = height

  if (w > maxWidth) {
    h = (h * maxWidth) / w
    w = maxWidth
  }
  if (h > maxHeight) {
    w = (w * maxHeight) / h
    h = maxHeight
  }

  return { width: Math.round(w), height: Math.round(h) }
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.FILE_READ_FAILED))
    reader.readAsDataURL(file)
  })
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',')
  const mime = parts[0].match(/:(.*?);/)?.[1] ?? 'image/jpeg'
  const bstr = atob(parts[1])
  const u8arr = new Uint8Array(bstr.length)
  for (let i = 0; i < bstr.length; i++) {
    u8arr[i] = bstr.charCodeAt(i)
  }
  return new Blob([u8arr], { type: mime })
}

/**
 * Resize a File to fit within maxWidth/maxHeight, outputting WebP (or JPEG fallback).
 */
export function resizeImage(
  file: File,
  maxWidth: number,
  maxHeight: number,
  quality = 0.9
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      const { width, height } = calculateDimensions(img.width, img.height, maxWidth, maxHeight)

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.CANVAS_CONTEXT_FAILED))
        return
      }
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, width, height)

      const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp')
      const outputFormat = supportsWebP ? 'image/webp' : 'image/jpeg'
      const ext = supportsWebP ? 'webp' : 'jpg'

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.IMAGE_PROCESS_FAILED))
            return
          }
          const baseName = file.name.replace(/\.[^/.]+$/, '')
          resolve(new File([blob], `${baseName}.${ext}`, { type: outputFormat, lastModified: Date.now() }))
        },
        outputFormat,
        quality
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(GLOBAL_MEDIA_PROCESSING_MESSAGES.IMAGE_LOAD_FAILED))
    }
    img.src = url
  })
}

/**
 * Optimize a canvas blob: scale down if > maxDimension, prefer WebP, fallback to JPEG.
 */
export function optimizeCanvas(
  canvas: HTMLCanvasElement,
  maxDimension = 2048,
  quality = 0.9
): Promise<Blob> {
  return new Promise((resolve) => {
    const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp')
    const outputFormat = supportsWebP ? 'image/webp' : 'image/jpeg'

    const { width, height } = canvas

    if (width <= maxDimension && height <= maxDimension) {
      canvas.toBlob((blob) => resolve(blob ?? new Blob()), outputFormat, quality)
      return
    }

    const { width: w, height: h } = calculateDimensions(width, height, maxDimension, maxDimension)
    const temp = document.createElement('canvas')
    temp.width = w
    temp.height = h
    const ctx = temp.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, 0, 0, w, h)
    temp.toBlob((blob) => resolve(blob ?? new Blob()), outputFormat, quality)
  })
}

export function createFileFromBlob(blob: Blob, baseName = 'image'): File {
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png'
  return new File([blob], `${baseName}.${ext}`, { type: blob.type, lastModified: Date.now() })
}
