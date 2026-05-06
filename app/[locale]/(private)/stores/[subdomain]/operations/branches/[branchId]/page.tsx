import { Building2 } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchDetailContent } from '@/features/stores/components/branch-detail-content';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getBranchWithStoreData, getOwnedStoreBySubdomainData } from '@/features/stores/data';
import type { BranchDetailPageProps } from '@/features/stores/types/branch-detail.types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.branches');
    return { title: t('detailPageTitle') };
}

export default async function BranchDetailPage({ params }: BranchDetailPageProps) {
    const { subdomain, branchId, locale } = await params;

    const { dbUser } = await requireAuth();

    const [store, branch, tHeader] = await Promise.all([
        getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id),
        getBranchWithStoreData(branchId),
        getTranslations('store.storePageHeader'),
    ]);

    if (!store) notFound();
    if (!branch || branch.storeId !== store.id) notFound();

    const storeBase = `/${locale}/stores/${subdomain}`;

    return (
        <ContainerInner className='flex grow flex-col'>
            <StoreDetailPageHeader
                locale={locale}
                subdomain={subdomain}
                title={branch.name}
                icon={<Building2 className="size-4" />}
                additionalCrumbs={[
                    { label: tHeader('operations'), href: `${storeBase}/operations` },
                    { label: tHeader('branches'), href: `${storeBase}/operations/branches` },
                    { label: branch.name },
                ]}
            />

            <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
                <BranchDetailContent branch={branch} storeId={store.id} subdomain={subdomain} />
            </Suspense>
        </ContainerInner>
    );
}
