'use client';

import { CalendarClock, Package } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useRef, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs';
import { useScrollIntoViewOnArrival } from '@/features/global/hooks/use-scroll-into-view-on-arrival';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { updateProductAction } from '@/features/products/actions/update-product.action';
import { PRODUCT_DETAIL_MESSAGES, PRODUCT_DETAIL_TAB_PARAM, PRODUCT_DETAIL_TABS } from '@/features/products/constants';
import type { BatchTabEnableStateProps, ProductAdminDetailTabsProps } from '@/features/products/types/components';

function BatchTabEnableState({ productId }: BatchTabEnableStateProps) {
  const t = useTranslations('store.productExpiry');
  const tGlobal = useTranslations();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleEnable() {
    startTransition(async () => {
      const result = await updateProductAction(productId, {
        basicInfo: { tracksExpiry: true },
      });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tGlobal, t('loadError'), result.messageValues));
        return;
      }
      router.refresh();
    });
  }

  return (
    <EmptyState
      rounded="control"
      icon={<CalendarClock className="size-7" />}
      iconVariant="orange"
      title={t('enableState.title')}
      description={t('enableState.description')}
      action={
        <Button variant="default" size="sm" onClick={handleEnable} isLoading={isPending}>
          {t('enableState.cta')}
        </Button>
      }
    />
  );
}

/**
 * ProductAdminDetailTabs
 *
 * Client component that owns the tab switching state.
 * The "Lotes y Vencimientos" tab is always visible — when tracksExpiry is false
 * it shows an enable CTA; when true it shows the batch content from the server.
 *
 * Shipping, branches and activity tabs used to be here as "coming soon" placeholders; they were
 * hidden until they exist (the messages are still in PRODUCT_DETAIL_MESSAGES).
 */
export function ProductAdminDetailTabs({
  productId,
  variantsContent,
  batchesContent,
  tracksExpiry,
}: ProductAdminDetailTabsProps) {
  const t = useTranslations();
  // The open tab lives in the URL (`?tab=batches`) so a link from anywhere, like the stock pencil of a
  // product with expiry, can open the batches tab
  const [tab, setTab] = useQueryState(
    PRODUCT_DETAIL_TAB_PARAM,
    parseAsStringLiteral(Object.values(PRODUCT_DETAIL_TABS)).withDefault(PRODUCT_DETAIL_TABS.VARIANTS),
  );

  // A link that arrives already pointing at a tab (the stock pencil of the products list, for a product
  // with expiry) lands on the page at the top: bring the tabs into view so the batches do not have to be searched for
  const tabsRef = useRef<HTMLDivElement>(null);
  // `arrived` is true for a few seconds after landing: the "Agregar lote" button of the batches tab pulses (see BatchTabContent)
  const arrived = useScrollIntoViewOnArrival(tabsRef, () => new URLSearchParams(window.location.search).has(PRODUCT_DETAIL_TAB_PARAM));

  return (
    <div ref={tabsRef} data-arrived={arrived} className="group/arrival scroll-mt-24">
      <Tabs value={tab} onValueChange={(value) => void setTab(value as typeof tab)}>
        <TabsList>
          <TabsTrigger value={PRODUCT_DETAIL_TABS.VARIANTS}>
            <Package className="h-4 w-4 shrink-0" />
            <span>{t(PRODUCT_DETAIL_MESSAGES.TAB_VARIANTS)}</span>
          </TabsTrigger>

          <TabsTrigger value={PRODUCT_DETAIL_TABS.BATCHES}>
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>{t('store.productExpiry.batchesTab')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value={PRODUCT_DETAIL_TABS.VARIANTS} className="mt-6">
          {variantsContent}
        </TabsContent>

        <TabsContent value={PRODUCT_DETAIL_TABS.BATCHES} className="mt-6">
          {tracksExpiry && batchesContent
            ? batchesContent
            : <BatchTabEnableState productId={productId} />
          }
        </TabsContent>
      </Tabs>
    </div>
  );
}
