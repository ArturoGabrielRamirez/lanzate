import { prisma } from '@/lib/prisma';

import type { StoreTheme } from '@prisma/client';

export async function getStoreThemesData(storeId: string): Promise<StoreTheme[]> {
    return prisma.storeTheme.findMany({
        where: { storeId },
        orderBy: { createdAt: 'asc' },
    });
}
