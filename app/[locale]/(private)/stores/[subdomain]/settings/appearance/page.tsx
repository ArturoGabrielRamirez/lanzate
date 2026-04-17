import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { getStoreThemesAction } from '@/features/stores/actions/get-store-themes.action';
import { StoreThemesManager } from '@/features/stores/components/settings/appearance/store-themes-manager';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Apariencia',
    description: 'Personalizá el aspecto visual de tu storefront',
};

export default async function StoreAppearancePage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const result = await getStoreThemesAction(subdomain);

    if (result.hasError || !result.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    return (
        <StoreThemesManager
            subdomain={subdomain}
            initialThemes={result.payload}
        />
    );
}
