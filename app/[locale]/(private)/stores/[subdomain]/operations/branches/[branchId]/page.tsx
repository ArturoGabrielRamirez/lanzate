import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchDetailHeader } from '@/features/stores/components/branch-detail-header';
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

    const [store, branch] = await Promise.all([
        getOwnedStoreBySubdomainData(subdomain.toLowerCase(), dbUser.id),
        getBranchWithStoreData(branchId),
    ]);

    if (!store) notFound();
    if (!branch || branch.storeId !== store.id) notFound();

    return (
        <ContainerInner className='flex flex-col gap-4'>
            <div className='grid md:grid-cols-[1fr_auto] gap-4'>
                <BranchDetailHeader branch={branch} subdomain={subdomain} />

                <Suspense fallback={null}>
                    <BranchStockSummary branchId={branch.id} subdomain={subdomain} />
                </Suspense>
            </div>
        </ContainerInner>
    );
}
