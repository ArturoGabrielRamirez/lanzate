import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchListFetcher } from '@/features/stores/components/branch-list-fetcher';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const tTitle = await getTranslations('stores.sidebar');
    const tDesc = await getTranslations('store.meta.branches');

    return {
        title: tTitle('branches'),
        description: tDesc('description'),
    };
}

interface BranchesPageProps {
    params: Promise<{ subdomain: string; locale: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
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
        <ContainerInner className='grow flex flex-col'>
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
