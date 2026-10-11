import { prisma } from '@/lib/prisma';

import type { BarcodeCache } from '@prisma/client';


export async function findBarcodeCache(barcode: string): Promise<BarcodeCache | null> {
  const hit = await prisma.barcodeCache.findUnique({ where: { barcode } });
  if (hit) {
    // Fire-and-forget: increment hit counter without blocking the response
    void prisma.barcodeCache.update({
      where: { barcode },
      data: { hitCount: { increment: 1 } },
    });
  }
  return hit;
}
