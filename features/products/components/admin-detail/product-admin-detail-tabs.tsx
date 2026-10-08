'use client';

import { Activity, CalendarClock, GitBranch, Package, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { updateProductAction } from '@/features/products/actions/update-product.action';
import { PRODUCT_DETAIL_MESSAGES } from '@/features/products/constants';
import type { ProductAdminDetailTabsProps } from '@/features/products/types/components';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/features/shadcn/components/ui/tabs';

const TRIGGER_CLASS =
  'flex items-center gap-2 rounded-none border-b-2 border-transparent px-4 py-3 text-sm font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

function BatchTabEnableState({ productId }: { productId: string }) {
  const t = useTranslations('store.productExpiry');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleEnable() {
    startTransition(async () => {
      const result = await updateProductAction(productId, {
        basicInfo: { tracksExpiry: true },
      });
      if (result.hasError) {
        toast.error(t('loadError'));
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed bg-muted/30 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-100">
        <CalendarClock className="size-7 text-orange-500" />
      </div>
      <div className="space-y-1">
        <p className="font-medium text-foreground">{t('enableState.title')}</p>
        <p className="text-sm text-muted-foreground">{t('enableState.description')}</p>
      </div>
      <Button
        variant="default"
        size="sm"
        onClick={handleEnable}
        isLoading={isPending}
      >
        {t('enableState.cta')}
      </Button>
    </div>
  );
}

/**
 * ProductAdminDetailTabs
 *
 * Client component that owns the tab switching state.
 * The "Lotes y Vencimientos" tab is always visible — when tracksExpiry is false
 * it shows an enable CTA; when true it shows the batch content from the server.
 */
export function ProductAdminDetailTabs({
  productId,
  variantsContent,
  batchesContent,
  tracksExpiry,
}: ProductAdminDetailTabsProps) {
  const t = useTranslations();

  return (
    <Tabs defaultValue="variants">
      <TabsList className="w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0 h-auto">
        <TabsTrigger value="variants" className={TRIGGER_CLASS}>
          <Package className="h-4 w-4 shrink-0" />
          <span>{t(PRODUCT_DETAIL_MESSAGES.TAB_VARIANTS)}</span>
        </TabsTrigger>

        <TabsTrigger value="shipping" className={TRIGGER_CLASS}>
          <Truck className="h-4 w-4 shrink-0" />
          <span>{t(PRODUCT_DETAIL_MESSAGES.TAB_SHIPPING)}</span>
        </TabsTrigger>

        <TabsTrigger value="branches" className={TRIGGER_CLASS}>
          <GitBranch className="h-4 w-4 shrink-0" />
          <span>{t(PRODUCT_DETAIL_MESSAGES.TAB_BRANCHES)}</span>
        </TabsTrigger>

        <TabsTrigger value="activity" className={TRIGGER_CLASS}>
          <Activity className="h-4 w-4 shrink-0" />
          <span>{t(PRODUCT_DETAIL_MESSAGES.TAB_ACTIVITY)}</span>
        </TabsTrigger>

        <TabsTrigger value="batches" className={TRIGGER_CLASS}>
          <CalendarClock className="h-4 w-4 shrink-0" />
          <span>{t('store.productExpiry.batchesTab')}</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="variants" className="mt-6">
        {variantsContent}
      </TabsContent>

      <TabsContent value="shipping" className="mt-6">
        <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
          <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
        </div>
      </TabsContent>

      <TabsContent value="branches" className="mt-6">
        <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
          <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
        </div>
      </TabsContent>

      <TabsContent value="activity" className="mt-6">
        <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
          <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
        </div>
      </TabsContent>

      <TabsContent value="batches" className="mt-6">
        {tracksExpiry && batchesContent
          ? batchesContent
          : <BatchTabEnableState productId={productId} />
        }
      </TabsContent>
    </Tabs>
  );
}
