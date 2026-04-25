import type { CreateStoreThemeInput } from '@/features/stores/types/store-theme.types';
import { prisma } from '@/lib/prisma';

import type { StoreTheme } from '@prisma/client';

export type { CreateStoreThemeInput };

export async function createStoreThemeData(
    storeId: string,
    input: CreateStoreThemeInput
): Promise<StoreTheme> {
    return prisma.storeTheme.create({
        data: {
            storeId,
            name: input.name,
            isActive: false,
            primaryColor: input.primaryColor,
            backgroundColor: input.backgroundColor,
            textColor: input.textColor,
            borderRadius: input.borderRadius,
            fontFamily: input.fontFamily,
            headerLayout: input.headerLayout,
            showHeaderLogo: input.showHeaderLogo,
            showFooter: input.showFooter,
            ...(input.homeSections != null && { homeSections: input.homeSections }),
        },
    });
}
