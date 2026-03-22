import { prisma } from '@/lib/prisma';

export async function deleteVariantData(variantId: string): Promise<void> {
  await prisma.productVariant.delete({
    where: { id: variantId },
  });
}
