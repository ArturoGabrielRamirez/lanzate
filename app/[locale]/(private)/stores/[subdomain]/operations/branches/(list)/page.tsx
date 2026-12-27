import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { BranchFilters } from '@/features/stores/components/branch-filters';
import { BranchListFetcher } from '@/features/stores/components/branch-list-fetcher';
import { BranchListSkeleton } from '@/features/stores/components/branch-list-skeleton';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { countBranchesWithoutOpeningHoursData } from '@/features/stores/data/count-branches-without-opening-hours.data';
import { countStoreBranchesData } from '@/features/stores/data/count-store-branches.data';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { BranchesPageProps } from '@/features/stores/types/branch-listing.types';
import { buildBranchesBanner } from '@/features/stores/utils/build-branches-banner';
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
 *
 * The subscription is resolved from the store's OWNER (accessContext.store.ownerId),
 * never from whoever is viewing the page — same rule as createBranchService's own
 * plan-limit check. An employee with can_manage_branches can reach this page too,
 * and has no subscription of their own to speak of; gating on their id would show
 * a FREE-tier limit regardless of the store's actual (owner's) plan.
 */
export default async function BranchesPage({
    params,
    searchParams,
}: BranchesPageProps) {
    const { subdomain, locale } = await params;
    const resolvedSearchParams = await searchParams;

    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext) notFound();
    if (accessContext.store.deletedAt) notFound();
    if (!accessContext.isOwner && !accessContext.permissions.can_manage_branches) {
        return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}`} />;
    }
    const storeId = accessContext.store.id;

    // Gates the "Transferir stock" trigger on BranchCardRow —
    // can_manage_branches (required to reach this page) is a different permission
    // from can_manage_stock, which the transfer action enforces server-side via
    // requireStoreAccessForAction(storeId, userId, 'can_manage_stock'). See
    // docs/inventory-branch-transfer.md hallazgo 2.
    const canManageStock = accessContext.isOwner || accessContext.permissions.can_manage_stock === true;

    const [subscription, currentBranchCount, branchesWithoutHours, t] = await Promise.all([
        getSubscriptionByUserIdData(accessContext.store.ownerId),
        countStoreBranchesData(storeId),
        countBranchesWithoutOpeningHoursData(storeId),
        getTranslations('store.branches'),
    ]);

    const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

    const banner = buildBranchesBanner(branchesWithoutHours, t);

    return (
        <ListPageLayout
            banner={banner ? <ListBanner {...banner} /> : undefined}
            toolbar={
                <BranchFilters
                    storeId={storeId}
                    accountType={accountType}
                    currentBranchCount={currentBranchCount}
                />
            }
        >
            {/* The footer (paginator) lives in BranchListContainer: it needs the fetched total */}
            <Suspense fallback={<BranchListSkeleton />}>
                <BranchListFetcher
                    storeId={storeId}
                    subdomain={subdomain}
                    searchParams={resolvedSearchParams}
                    canManageStock={canManageStock}
                />
            </Suspense>
        </ListPageLayout>
    );
}
