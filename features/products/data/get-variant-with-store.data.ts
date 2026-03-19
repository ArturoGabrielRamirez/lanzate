"use server"

import { prisma } from "@/lib/prisma";

/**
 * Get a product variant with its associated product and store data.
 * Used for ownership validation in inventory operations.
 */
export async function getVariantWithStoreData(variantId: string) {
  return await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: {
        include: {
          store: true,
        },
      },
    },
  });
}
