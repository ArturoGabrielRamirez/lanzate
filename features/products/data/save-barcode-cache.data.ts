import type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';
import { prisma } from '@/lib/prisma';

export async function saveBarcodeCache(
  barcode: string,
  result: BarcodeLookupResult
): Promise<void> {
  await prisma.barcodeCache.upsert({
    where: { barcode },
    create: {
      barcode,
      name: result.name,
      brand: result.brand,
      description: result.description,
      imageUrl: result.imageUrl,
      quantity: result.quantity,
      source: result.source,
    },
    update: {
      name: result.name,
      // Don't overwrite existing non-null fields with null — preserve higher-quality data
      ...(result.brand != null && { brand: result.brand }),
      ...(result.description != null && { description: result.description }),
      ...(result.imageUrl != null && { imageUrl: result.imageUrl }),
      ...(result.quantity != null && { quantity: result.quantity }),
      source: result.source,
    },
  });
}
