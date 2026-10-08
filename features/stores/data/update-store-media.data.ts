/**
 * Update Store Media Data Function
 *
 * Pure database operation to update the logo and/or cover image
 * of a store by its ID.
 *
 * @param storeId - The ID of the store to update
 * @param input - Fields to update (logoUrl and/or coverImage, plus optional crop coords)
 * @returns The updated store record
 */
import { Prisma } from '@prisma/client';

import type { CropCoords } from '@/features/global/types/media.types';
import { prisma } from '@/lib/prisma';


import type { Store } from '@prisma/client';

export interface UpdateStoreMediaInput {
  logoUrl?: string | null;
  coverImage?: string | null;
  /** Non-destructive crop coordinates for the store logo (0.0–1.0 fractions). */
  logoCrop?: CropCoords | null;
  /** Non-destructive crop coordinates for the store banner (0.0–1.0 fractions). */
  bannerCrop?: CropCoords | null;
}

/**
 * Converts a CropCoords value to a Prisma-compatible Json input.
 * Prisma requires `Prisma.JsonNull` for explicit null on nullable Json fields.
 */
function toPrismaJson(value: CropCoords | null): Prisma.NullableJsonNullValueInput | Prisma.InputJsonValue {
  if (value === null) {
    return Prisma.JsonNull
  }
  return value as unknown as Prisma.InputJsonValue
}

export async function updateStoreMediaData(
  storeId: string,
  input: UpdateStoreMediaInput
): Promise<Store> {
  const { logoCrop, bannerCrop, ...rest } = input;

  return prisma.store.update({
    where: { id: storeId },
    data: {
      ...rest,
      // Only include crop fields when they are explicitly provided (not undefined)
      ...(logoCrop !== undefined && { logoCrop: toPrismaJson(logoCrop) }),
      ...(bannerCrop !== undefined && { bannerCrop: toPrismaJson(bannerCrop) }),
    },
  });
}
