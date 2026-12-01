'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { handleEnableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-enable-expiry-tracking.action';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';
import { useExpiryActivation } from '@/features/product-expiry/hooks/use-expiry-activation';
import type { ExpiryUntrackedRowProps } from '@/features/product-expiry/types';

export function ExpiryUntrackedRow({ product, subdomain }: ExpiryUntrackedRowProps) {
  const t = useTranslations('store.productExpiry.untrackedRow');

  // This row activates with only `can_manage_stock` (as it always did): the hook decides between activating
  // directly and opening the lots wizard, shows the real error (with its values) and refreshes the route
  const activation = useExpiryActivation({
    subdomain,
    productId: product.id,
    directPermission: 'can_manage_stock',
    activateDirect: () => handleEnableExpiryTrackingAction(subdomain, product.id),
  });
  const isPending = activation.isPending;

  return (
    <IndustrialTableRow gridClassName={EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={<Avatar shape="square" alt={product.name} fallback={<Package className="h-5 w-5 text-muted-foreground" />} />}
        title={
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="min-w-0 truncate text-sm font-medium">{product.name}</span>
            <ProductNotSellableBadge status={product.status} />
          </span>
        }
      />
      <BaseCardFooter align="center">
        <Button variant="outline" size="sm" onClick={activation.start} disabled={isPending} aria-busy={isPending} className="whitespace-nowrap">
          {isPending ? t('activating') : t('activate')}
        </Button>
        {activation.wizard}
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
