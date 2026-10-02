'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { Button } from '@/features/global/components/button/button';
import { handleEnableExpiryTrackingAction } from '@/features/product-expiry/actions/handle-enable-expiry-tracking.action';
import type { ExpiryUntrackedRowProps } from '@/features/product-expiry/types';

export function ExpiryUntrackedRow({ product, subdomain }: ExpiryUntrackedRowProps) {
  const t = useTranslations('store.productExpiry.untrackedRow');
  const [isPending, startTransition] = useTransition();

  function handleActivate() {
    startTransition(async () => {
      await handleEnableExpiryTrackingAction(subdomain, product.id);
    });
  }

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-border/50 first:border-t-0 hover:bg-muted/30 transition-colors">
      <span className="text-sm font-medium text-foreground truncate">{product.name}</span>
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
