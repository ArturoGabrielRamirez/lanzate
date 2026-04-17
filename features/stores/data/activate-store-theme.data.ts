import { prisma } from '@/lib/prisma';

import type { StoreTheme } from '@prisma/client';

/**
 * Activates a theme for the given store.
 * Deactivates all other themes in the same transaction to maintain the
 * invariant that only one theme per store has isActive = true.
 */
export async function activateStoreThemeData(
    themeId: string,
    storeId: string
): Promise<StoreTheme> {
    return prisma.$transaction(async (tx) => {
        await tx.storeTheme.updateMany({
            where: { storeId },
            data: { isActive: false },
        });

        return tx.storeTheme.update({
            where: { id: themeId },
            data: { isActive: true },
        });
    });
}
