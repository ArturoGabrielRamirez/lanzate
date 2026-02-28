/**
 * Scan Product Service
 *
 * Validates the image file, converts it for the AI layer, and returns
 * the structured product data extracted from the photo.
 */

import { scanProductData } from '@/features/products/data/scan-product.data';
import type { ScanProductInput, ScanProductResult } from '@/features/products/types/scan-product.types';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function scanProductService(input: ScanProductInput): Promise<ScanProductResult> {
  const { file } = input;

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new Error(`Tipo de archivo no soportado: ${file.type}. Usá JPEG, PNG, WebP o GIF.`);
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('La imagen es demasiado grande. El máximo es 10 MB.');
  }

  const imageBuffer = await file.arrayBuffer();

  return scanProductData(imageBuffer, file.type);
}
