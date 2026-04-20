import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { AlertSettingsFetcher } from '@/features/stores/components/settings/alerts/alert-settings-fetcher';
import { AlertSettingsSkeleton } from '@/features/stores/components/settings/alerts/alert-settings-skeleton';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.alerts');
    return { title: t('title'), description: t('description') };
}

export default async function StoreAlertsPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    return (
        <Suspense fallback={<AlertSettingsSkeleton />}>
            <AlertSettingsFetcher storeId={storeResult.payload.id} />
        </Suspense>
    );
}
