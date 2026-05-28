import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchFilters } from '@/features/stores/components/branch-filters';
import { BranchListFetcher } from '@/features/stores/components/branch-list-fetcher';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';
import type { BranchesPageProps } from '@/features/stores/types/branch-listing.types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const tTitle = await getTranslations('store.sidebar');
    const tDesc = await getTranslations('store.meta.branches');

    return {
        title: tTitle('branches'),
        description: tDesc('description'),
    };
}

export default async function BranchesPage({
    params,
    searchParams,
}: BranchesPageProps) {
    const { subdomain } = await params;
    const resolvedSearchParams = await searchParams;

    const { dbUser } = await requireAuth();

    const store = await getOwnedStoreBySubdomainData(
        subdomain.toLowerCase(),
        dbUser.id,
    );

    if (!store) {
        notFound();
    }

    return (
        <ContainerInner className='grow flex flex-col gap-4'>
            <BranchFilters storeId={store.id} />
            <Suspense fallback={<BranchListSkeleton />}>
                <BranchListFetcher
                    storeId={store.id}
                    subdomain={subdomain}
                    searchParams={resolvedSearchParams}
                />
            </Suspense>
        </ContainerInner>
    );
}
