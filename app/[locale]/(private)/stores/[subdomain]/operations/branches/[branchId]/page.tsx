import { Building2 } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { BranchDetailContent } from '@/features/stores/components/branch-detail-content';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { StoreDetailPageHeader } from '@/features/stores/components/store-detail-page-header';
import { getBranchWithStoreData } from '@/features/stores/data';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import type { BranchDetailPageProps } from '@/features/stores/types/branch-detail.types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('store.branches');
    return { title: t('detailPageTitle') };
}

export default async function BranchDetailPage({ params }: BranchDetailPageProps) {
    const { subdomain, branchId, locale } = await params;

    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    if (!accessContext) notFound();
    if (!accessContext.isOwner && !accessContext.permissions.can_manage_branches) {
        return <StoreAccessDenied storeName={accessContext.store.name} backHref={`/${locale}/stores/${subdomain}/operations/branches`} />;
    }

    const [branch, tHeader] = await Promise.all([
        getBranchWithStoreData(branchId),
        getTranslations('store.storePageHeader'),
    ]);

    if (!branch || branch.storeId !== accessContext.store.id) notFound();

    const storeBase = `/${locale}/stores/${subdomain}`;

    // Serialize Decimal fields before passing to Client Component
    const serializedBranch = {
        ...branch,
        deliveryFlatRate: branch.deliveryFlatRate !== null ? Number(branch.deliveryFlatRate) : null,
        deliveryFreeAbove: branch.deliveryFreeAbove !== null ? Number(branch.deliveryFreeAbove) : null,
        store: {
            ...branch.store,
            taxRate: Number(branch.store.taxRate),
            deliveryFlatRate: branch.store.deliveryFlatRate !== null ? Number(branch.store.deliveryFlatRate) : null,
            deliveryFreeAbove: branch.store.deliveryFreeAbove !== null ? Number(branch.store.deliveryFreeAbove) : null,
        },
    };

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
                <BranchDetailContent branch={serializedBranch} storeId={accessContext.store.id} subdomain={subdomain} />
            </Suspense>
        </ContainerInner>
    );
}
