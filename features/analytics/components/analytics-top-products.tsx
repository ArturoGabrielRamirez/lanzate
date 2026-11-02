'use client';

import { ChevronDown, ChevronUp, Package, Trophy } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { ANALYTICS_TOP_PRODUCTS_VISIBLE } from '@/features/analytics/constants/analytics-top-products.constants';
import type { AnalyticsTopProductsProps } from '@/features/analytics/types';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Analytics Top Products
 *
 * Receives the pre-fetched top products as props and ranks them in compact rows (thumbnail, name
 * and units, revenue). Shows the first few in the page. "Ver más" opens the whole ranking as a
 * panel that grows upward over what is above the card, anchored to the card's bottom edge, so
 * nothing in the page moves or stretches; the short card stays in place under it. The panel
 * closes with "Ver menos", with Escape or by clicking outside of it.
 */
export function AnalyticsTopProducts({ products }: AnalyticsTopProductsProps) {
  const t = useTranslations('store.analytics');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasMore = products.length > ANALYTICS_TOP_PRODUCTS_VISIBLE;

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  function renderCard(items: AnalyticsTopProductsProps['products'], expanded: boolean) {
    return (
      <BaseCard
        rounded="md"
        size="sm"
        padding="none"
        grainy
        divided
        className={cn(expanded ? 'absolute inset-x-0 bottom-0 z-20 shadow-2xl' : 'h-full', !expanded && isOpen && 'invisible')}
        aria-hidden={!expanded && isOpen ? true : undefined}
      >
        <BaseCardHeader
          icon={<Trophy className="size-4" />}
          title={t('topProducts.title')}
          action={
            hasMore ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsOpen((current) => !current)}
                aria-expanded={isOpen}
                tabIndex={!expanded && isOpen ? -1 : undefined}
                endIcon={expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              >
                {expanded ? t('topProducts.showLess') : t('topProducts.showMore')}
              </Button>
            ) : undefined
          }
        />
        <BaseCardContent className="flex min-h-0 flex-1 flex-col">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {t('topProducts.noProducts')}
            </p>
          ) : (
            <ol className="flex flex-1 flex-col divide-y divide-border">
              {items.map((product, index) => (
                <li key={product.productId} className="flex min-h-12 flex-1 items-center gap-3 px-3 py-2">
                  {product.imageUrl ? (
                    <Image
                      src={product.imageUrl}
                      alt={product.productName}
                      width={32}
                      height={32}
                      className="size-8 shrink-0 rounded-md object-cover"
                    />
                  ) : (
                    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted">
                      <Package className="size-4 text-muted-foreground" />
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Text size="sm" className="truncate font-medium">
                      {`${index + 1}. ${product.productName}`}
                    </Text>
                    <Text size="xs" className="truncate">
                      {`${product.totalUnits} ${t('topProducts.units')}`}
                    </Text>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                    {formatCurrency(product.totalRevenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </BaseCardContent>
      </BaseCard>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full">
      {renderCard(products.slice(0, ANALYTICS_TOP_PRODUCTS_VISIBLE), false)}
      {isOpen && renderCard(products, true)}
    </div>
  );
}
