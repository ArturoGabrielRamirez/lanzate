'use client';


import { Activity, CalendarClock, GitBranch, Package, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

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

/**
 * ProductAdminDetailTabs
 *
 * Client component that owns the tab switching state.
 * Accepts the variants section as a ReactNode slot so server components
 * (async fetchers + Suspense) can be passed in from the server.
 *
 * Conditionally renders a "Lotes y Vencimientos" tab when tracksExpiry is true.
 */
export function ProductAdminDetailTabs({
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

        {/* Conditional "Lotes y Vencimientos" tab — only rendered when tracksExpiry is true */}
        {tracksExpiry === true && (
          <TabsTrigger value="batches" className={TRIGGER_CLASS}>
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>{t('store.productExpiry.batchesTab')}</span>
          </TabsTrigger>
        )}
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

      {tracksExpiry === true && (
        <TabsContent value="batches" className="mt-6">
          {batchesContent}
        </TabsContent>
      )}
    </Tabs>
  );
}
