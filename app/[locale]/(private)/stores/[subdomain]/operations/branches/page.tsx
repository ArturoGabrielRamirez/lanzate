import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserEmailData } from '@/features/billing/data/getSubscriptionByUserEmail.data';
import { ContainerInner } from '@/features/global/components/container';
import { BranchFilters } from '@/features/stores/components/branch-filters';
import { BranchListFetcher } from '@/features/stores/components/branch-list-fetcher';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';
import { countStoreBranchesData } from '@/features/stores/data/count-store-branches.data';
import { requireStoreAccess } from '@/features/stores/services/require-store-access.service';
import type { BranchesPageProps } from '@/features/stores/types/branch-listing.types';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const tTitle = await getTranslations('store.sidebar');
    const tDesc = await getTranslations('store.meta.branches');

    return {
        title: tTitle('branches'),
        description: tDesc('description'),
    };
}

/**
 * Branches Page
 *
 * Server component that displays the branch listing dashboard for a store.
 * Fetches subscription data and branch count to power the AddBranchButtonGate
 * in BranchFilters for limit enforcement.
 */
export default async function BranchesPage({
    params,
    searchParams,
}: BranchesPageProps) {
    const { subdomain } = await params;
    const resolvedSearchParams = await searchParams;

    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccess(subdomain, dbUser.id, 'can_manage_branches');
    const storeId = accessContext.store.id;

    const [subscription, currentBranchCount] = await Promise.all([
        getSubscriptionByUserEmailData(dbUser.email),
        countStoreBranchesData(storeId),
    ]);

    const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

    return (
        <ContainerInner className='grow flex flex-col gap-4'>
            <BranchFilters
                storeId={storeId}
                accountType={accountType}
                currentBranchCount={currentBranchCount}
            />
            <Suspense fallback={<BranchListSkeleton />}>
                <BranchListFetcher
                    storeId={storeId}
                    subdomain={subdomain}
                    searchParams={resolvedSearchParams}
                />
            </Suspense>
        </ContainerInner>
    );
}
