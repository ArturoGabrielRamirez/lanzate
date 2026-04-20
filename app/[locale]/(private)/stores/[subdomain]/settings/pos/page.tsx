import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { getStoreHeaderAction } from '@/features/stores/actions/get-store-header.action';
import { PosCardSkeleton } from '@/features/stores/components/settings/pos/pos-card-skeleton';
import { PosCheckoutCardFetcher } from '@/features/stores/components/settings/pos/pos-checkout-card-fetcher';
import { PosDisplayCardFetcher } from '@/features/stores/components/settings/pos/pos-display-card-fetcher';
import { PosPermissionsCardFetcher } from '@/features/stores/components/settings/pos/pos-permissions-card-fetcher';
import type { StorefrontPageProps } from '@/features/stores/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.settings.pos');
    return { title: t('title'), description: t('description') };
}

export default async function StorePosSettingsPage({ params }: StorefrontPageProps) {
    const { subdomain } = await params;

    const storeResult = await getStoreHeaderAction(subdomain);

    if (storeResult.hasError || !storeResult.payload) {
        const locale = await getLocale();
        redirect(`/${locale}/stores`);
    }

    const storeId = storeResult.payload.id;

    return (
        <div className="grid lg:grid-cols-2 gap-6">
            <Suspense fallback={<PosCardSkeleton />}>
                <PosCheckoutCardFetcher storeId={storeId} />
            </Suspense>
            <Suspense fallback={<PosCardSkeleton />}>
                <PosPermissionsCardFetcher storeId={storeId} />
            </Suspense>
            <Suspense fallback={<PosCardSkeleton />}>
                <PosDisplayCardFetcher storeId={storeId} />
            </Suspense>
        </div>
    );
}
