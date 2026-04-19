import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { PageHeader } from '@/features/global/components/page-header/page-header';
import { BranchDetailHeader } from '@/features/stores/components/branch-detail-header';
import { BranchPaymentMethodsSection } from '@/features/stores/components/branch-payment-methods-section';
import { BranchStockSummary } from '@/features/stores/components/branch-stock-summary';
import { getBranchWithStoreData, getOwnedStoreBySubdomainData } from '@/features/stores/data';
import type { BranchDetailPageProps } from '@/features/stores/types/branch-detail.types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.branches');
    return { title: t('detailPageTitle') };
}

export default async function BranchDetailPage({ params }: BranchDetailPageProps) {
    const { subdomain, branchId } = await params;

    const { dbUser } = await requireAuth();

    const [store, branch, tHeader, tLayout] = await Promise.all([
        getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id),
        getBranchWithStoreData(branchId),
        getTranslations('store.storePageHeader'),
        getTranslations('layout.bottomNav'),
    ]);

    if (!store) notFound();
    if (!branch || branch.storeId !== store.id) notFound();

    const storeBase = `/stores/${subdomain}`;
    const breadcrumbs = [
        { label: tLayout('stores'), href: '/stores' },
        { label: subdomain, href: storeBase },
        { label: tHeader('operations'), href: `${storeBase}/operations` },
        { label: tHeader('branches'), href: `${storeBase}/operations` },
        { label: branch.name },
    ];

    return (
        <ContainerInner className='flex flex-col'>
            <PageHeader
                title={branch.name}
                breadcrumbs={breadcrumbs}
                titleSize="sm"
                titleClassName="text-muted-foreground"
            />

            <div className='flex flex-col gap-4'>
                <div className='grid md:grid-cols-[1fr_auto] gap-4'>
                    <BranchDetailHeader branch={branch} subdomain={subdomain} />

                    <Suspense fallback={null}>
                        <BranchStockSummary branchId={branch.id} subdomain={subdomain} />
                    </Suspense>
                </div>

                <Suspense fallback={null}>
                    <BranchPaymentMethodsSection branchId={branch.id} storeId={store.id} />
                </Suspense>
            </div>
        </ContainerInner>
    );
}
