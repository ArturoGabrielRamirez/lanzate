'use client';

import { Package } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { handleEnableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-enable-expiry-tracking.action';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { EXPIRY_UNTRACKED_ROW_GRID_CLASSNAME } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { ExpiryUntrackedRowProps } from '@/features/product-expiry/types';

export function ExpiryUntrackedRow({ product, subdomain }: ExpiryUntrackedRowProps) {
  const t = useTranslations('store.productExpiry.untrackedRow');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleActivate() {
    startTransition(async () => {
      const toastId = toast.loading(t('activating'));
      const result = await handleEnableExpiryTrackingAction(subdomain, product.id);

      if (result.hasError) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED), { id: toastId });
        return;
      }

      toast.success(tGlobal(PRODUCT_EXPIRY_SUCCESS_MESSAGES.TRACKING_ENABLED), { id: toastId });
      router.refresh();
    });
  }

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
        <Button variant="outline" size="sm" onClick={handleActivate} disabled={isPending} aria-busy={isPending} className="whitespace-nowrap">
          {isPending ? t('activating') : t('activate')}
        </Button>
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
