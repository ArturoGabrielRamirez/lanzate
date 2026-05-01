import { Star } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { BranchTopProducts } from '@/features/stores/components/branch-top-products';
import type { BranchTopProductsProps } from '@/features/stores/types';

export async function BranchTopProductsCard({ branchId, subdomain, limit }: BranchTopProductsProps) {
  const t = await getTranslations('store.branches.detail.topProducts');

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="h-full">
      <BaseCardHeader
        icon={<Star className="size-4 text-muted-foreground" />}
        title={t('sectionTitle')}
      />
      <BaseCardContent className="flex flex-col gap-2">
        <Suspense fallback={null}>
          <BranchTopProducts branchId={branchId} subdomain={subdomain} limit={limit} showHeader={false} />
        </Suspense>
      </BaseCardContent>
    </BaseCard>
  );
}
