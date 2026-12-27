import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getStoreThemesAction } from '@/features/stores/actions/get-store-themes.action';
import { AppearancePageContent } from '@/features/stores/components/settings/appearance/appearance-page-content';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { DEFAULT_STORE_THEME } from '@/features/stores/constants/store.constants';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { StoreTheme, StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.appearance');
    return { title: t('metaTitle'), description: t('metaDescription') };
}

export default async function StoreAppearancePage({ params }: StorefrontPageProps) {
    const { subdomain, locale } = await params;
    const { dbUser } = await requireAuth();

    const [themesResult, accessContext] = await Promise.all([
        getStoreThemesAction(subdomain),
        getStoreAccessContextData(subdomain, dbUser.id),
    ]);

    if (!accessContext) notFound();
    if (accessContext.store.deletedAt) notFound();

    if (!accessContext.isOwner && !accessContext.permissions.can_manage_store) {
        return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
    }

    if (themesResult.hasError || !themesResult.payload) notFoundOrThrow(themesResult);

    const themes = themesResult.payload;
    const store = accessContext.store;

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
