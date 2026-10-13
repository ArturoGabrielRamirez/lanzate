import { BarChart3 } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { BranchStockSummary } from '@/features/stores/components/branch-stock-summary';
import type { BranchStockSummaryProps } from '@/features/stores/types';

export async function BranchInventoryKpisCard({ branchId, storeId, subdomain }: BranchStockSummaryProps) {
  const t = await getTranslations('store.branches.detail.stockSummary');

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<BarChart3 className="size-4" />}
        title={t('sectionTitle')}
        action={<Badge size="sm" variant="success">{t('live')}</Badge>}
      />
      <BaseCardContent>
        <Suspense fallback={null}>
          <BranchStockSummary branchId={branchId} storeId={storeId} subdomain={subdomain} />
        </Suspense>
      </BaseCardContent>
    </BaseCard>
  );
}
