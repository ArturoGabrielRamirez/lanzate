import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { getStoreThemesAction } from '@/features/stores/actions/get-store-themes.action';
import { AppearancePageContent } from '@/features/stores/components/settings/appearance/appearance-page-content';
import { DEFAULT_STORE_THEME } from '@/features/stores/constants/store.constants';
import type { StoreTheme, StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Apariencia',
    description: 'Personalizá el aspecto visual de tu storefront',
};

export default async function StoreAppearancePage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const [themesResult, storeResult] = await Promise.all([
        getStoreThemesAction(subdomain),
        getStoreHeaderAction(subdomain),
    ]);

    if (themesResult.hasError || !themesResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const themes = themesResult.payload;
    const store = storeResult.payload;

    const activeTheme = themes.find((t) => t.isActive);
    const initialActiveTheme: StoreTheme = activeTheme
        ? {
              primaryColor: activeTheme.primaryColor,
              backgroundColor: activeTheme.backgroundColor,
              textColor: activeTheme.textColor,
              borderRadius: activeTheme.borderRadius as StoreTheme['borderRadius'],
              fontFamily: activeTheme.fontFamily as StoreTheme['fontFamily'],
              headerLayout: activeTheme.headerLayout as StoreTheme['headerLayout'],
              showHeaderLogo: activeTheme.showHeaderLogo,
              showFooter: activeTheme.showFooter,
          }
        : DEFAULT_STORE_THEME;

    return (
        <AppearancePageContent
            subdomain={subdomain}
            storeName={store?.name ?? subdomain}
            logoUrl={store?.logoUrl}
            storeDescription={store?.description}
            initialThemes={themes}
            initialActiveTheme={initialActiveTheme}
        />
    );
}
