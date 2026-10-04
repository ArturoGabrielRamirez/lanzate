/**
 * Find Store By Subdomain For Bot Data Function
 *
 * Queries a Store by subdomain and returns the minimal fields needed
 * by the WhatsApp bot to resolve store context and check quota.
 * Returns null when no store matches the subdomain.
 *
 * @param subdomain - The store subdomain to look up
 * @returns Store context fields or null
 */

import type { ResolveStoreResult } from '@/features/whatsapp-bot/types/whatsapp.types';
import { prisma } from '@/lib/prisma';


export async function findStoreBySubdomainForBotData(
  subdomain: string
): Promise<ResolveStoreResult> {
  const store = await prisma.store.findUnique({
    where: { subdomain },
    select: {
      id: true,
      ownerId: true,
      name: true,
      subdomain: true,
    },
  });

  if (!store) return null;

  return {
    storeId: store.id,
    ownerId: store.ownerId,
    storeName: store.name,
    subdomain: store.subdomain,
  };
}
