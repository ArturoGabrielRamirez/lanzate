import { Prisma } from '@prisma/client';

import type { UpdateStoreThemeInput } from '@/features/stores/types/store-theme.types';
import { prisma } from '@/lib/prisma';

import type { StoreTheme } from '@prisma/client';

export type { UpdateStoreThemeInput };

export async function updateStoreThemeData(
    themeId: string,
    input: UpdateStoreThemeInput
): Promise<StoreTheme> {
    const { homeSections, ...rest } = input;

    return prisma.storeTheme.update({
        where: { id: themeId },
        data: {
            ...rest,
            ...(homeSections !== undefined && {
                homeSections: homeSections ?? Prisma.JsonNull,
            }),
        },
    });
}
