import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { GeneralSettingsContent } from '@/features/stores/components/settings/general/general-settings-content';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.general');
    return { title: t('title'), description: t('description') };
}

export default async function StoreGeneralPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    return <GeneralSettingsContent />;
}
