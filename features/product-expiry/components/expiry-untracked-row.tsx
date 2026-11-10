'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { handleEnableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-enable-expiry-tracking.action';
import { ProductNotSellableBadge } from '@/features/product-expiry/components/product-not-sellable-badge';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { ExpiryUntrackedRowProps } from '@/features/product-expiry/types';

export function ExpiryUntrackedRow({ product, subdomain }: ExpiryUntrackedRowProps) {
  const t = useTranslations('store.productExpiry.untrackedRow');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleActivate() {
    startTransition(async () => {
      const result = await handleEnableExpiryTrackingAction(subdomain, product.id);

      if (result.hasError) {
        toast.error(tGlobal(result.message ?? PRODUCT_EXPIRY_ERROR_MESSAGES.ACTION_FAILED));
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-border/50 first:border-t-0 hover:bg-muted/30 transition-colors">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="text-sm font-medium text-foreground truncate">{product.name}</span>
        <ProductNotSellableBadge status={product.status} />
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={handleActivate}
        disabled={isPending}
        className="shrink-0 text-xs h-7"
      >
        {isPending ? t('activating') : t('activate')}
      </Button>
    </div>
  );
}
