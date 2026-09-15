import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchFilters } from '@/features/stores/components/branch-filters';
import { BranchListFetcher } from '@/features/stores/components/branch-list-fetcher';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';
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

    const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_manage_branches');

    return (
        <ContainerInner className='grow flex flex-col gap-4'>
            <BranchFilters storeId={accessContext.store.id} />
            <Suspense fallback={<BranchListSkeleton />}>
                <BranchListFetcher
                    storeId={accessContext.store.id}
                    subdomain={subdomain}
                    searchParams={resolvedSearchParams}
                />
            </Suspense>
        </ContainerInner>
    );
}
