import type { PrismaTransactionClient } from '@/features/global/types';

import type { AttributeType, StoreAttributeDefinition } from '@prisma/client';

/**
 * Resolves an attribute name to the store's canonical StoreAttributeDefinition,
 * creating one if this is the first time the (normalized) name is used.
 *
 * Matching is by trim().toLowerCase() so "Color"/"color"/" Color " all
 * resolve to the same definition — the definition's own `name` keeps
 * whichever casing was seen first. If a definition already exists under a
 * different `type` than requested, the existing type wins (first-seen type
 * is authoritative; this is a known edge case, not actively reconciled).
 */
export async function resolveAttributeDefinition(
  tx: PrismaTransactionClient,
  storeId: string,
  rawName: string,
  type: AttributeType
): Promise<StoreAttributeDefinition> {
  const normalizedName = rawName.trim().toLowerCase();

  const existing = await tx.storeAttributeDefinition.findUnique({
    where: { storeId_normalizedName: { storeId, normalizedName } },
  });
  if (existing) return existing;

  return tx.storeAttributeDefinition.create({
    data: { storeId, name: rawName.trim(), normalizedName, type },
  });
}
