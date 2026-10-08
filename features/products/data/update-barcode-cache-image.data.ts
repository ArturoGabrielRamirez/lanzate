import { prisma } from '@/lib/prisma';

export async function updateBarcodeCacheImage(
  barcode: string,
  imageUrl: string
): Promise<void> {
  await prisma.barcodeCache.update({
    where: { barcode },
    data: { imageUrl },
  });
}
