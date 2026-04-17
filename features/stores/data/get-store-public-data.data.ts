import { STOREFRONT_DEFAULT_HOME_SECTIONS } from '@/features/storefront/constants';
import type { AnyPageSection } from '@/features/storefront/types/storefront-sections.types';
import { DEFAULT_STORE_THEME } from '@/features/stores/constants/store.constants';
import type { StorePublicData } from '@/features/stores/types';
import { mapPrismaThemeToStoreTheme } from '@/features/stores/utils/map-prisma-theme-to-store-theme';
import { prisma } from '@/lib/prisma';

export async function getStorePublicDataData(
    subdomain: string
): Promise<StorePublicData | null> {
    const store = await prisma.store.findUnique({
        where: { subdomain },
        include: {
            themes: {
                where: { isActive: true },
                take: 1,
            },
        },
    });

    if (!store) {
        return null;
    }

    const themeRow = store.themes[0];
    const theme = themeRow ? mapPrismaThemeToStoreTheme(themeRow) : DEFAULT_STORE_THEME;

    const homeSections: AnyPageSection[] =
        themeRow?.homeSections
            ? (themeRow.homeSections as unknown as AnyPageSection[])
            : STOREFRONT_DEFAULT_HOME_SECTIONS;

    const { themes: _, ...storeWithoutThemes } = store;

    return {
        store: storeWithoutThemes,
        theme,
        homeSections,
    };
}
