import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { AlertSettingsFetcher } from '@/features/stores/components/settings/alerts/alert-settings-fetcher';
import { AlertSettingsSkeleton } from '@/features/stores/components/settings/alerts/alert-settings-skeleton';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.alerts');
    return { title: t('title'), description: t('description') };
}

export default async function StoreAlertsPage({ params }: StorefrontPageProps) {
    const { subdomain, locale } = await params;
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext) notFound();
    if (accessContext.store.deletedAt) notFound();

    if (!accessContext.isOwner && !accessContext.permissions.can_manage_store) {
        return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
    }

    return (
        <Suspense fallback={<AlertSettingsSkeleton />}>
            <AlertSettingsFetcher storeId={accessContext.store.id} />
        </Suspense>
    );
}
