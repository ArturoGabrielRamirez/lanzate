'use client';

import { ChevronDown, ChevronUp, Package, Trophy } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  ANALYTICS_TOP_PRODUCTS_EXPANDED_LIST_CLASS,
  ANALYTICS_TOP_PRODUCTS_VISIBLE,
} from '@/features/analytics/constants/analytics-top-products.constants';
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
 * and units, revenue). Shows the first few; when there are more, the header has a button to see
 * all of them and to go back to the short list.
 */
export function AnalyticsTopProducts({ products }: AnalyticsTopProductsProps) {
  const t = useTranslations('store.analytics');
  const [showAll, setShowAll] = useState(false);

  const hasMore = products.length > ANALYTICS_TOP_PRODUCTS_VISIBLE;
  const visibleProducts = showAll ? products : products.slice(0, ANALYTICS_TOP_PRODUCTS_VISIBLE);

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="h-full">
      <BaseCardHeader
        icon={<Trophy className="size-4" />}
        title={t('topProducts.title')}
        action={
          hasMore ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowAll((current) => !current)}
              aria-expanded={showAll}
              endIcon={showAll ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            >
              {showAll ? t('topProducts.showLess') : t('topProducts.showAll', { count: products.length })}
            </Button>
          ) : undefined
        }
      />
      <BaseCardContent className="flex min-h-0 flex-1 flex-col">
        {products.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {t('topProducts.noProducts')}
          </p>
        ) : (
          <ol
            className={cn(
              'flex flex-1 flex-col divide-y divide-border',
              showAll && ANALYTICS_TOP_PRODUCTS_EXPANDED_LIST_CLASS,
            )}
          >
            {visibleProducts.map((product, index) => (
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
