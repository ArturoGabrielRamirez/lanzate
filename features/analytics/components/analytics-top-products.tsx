'use client';

import { ChevronDown, ChevronUp, Package, Trophy } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ANALYTICS_TOP_PRODUCTS_VISIBLE } from '@/features/analytics/constants/analytics-top-products.constants';
import type { AnalyticsTopProductsProps } from '@/features/analytics/types';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Analytics Top Products
 *
 * Receives the pre-fetched top products as props and ranks them with thumbnail, name, revenue
 * (primary metric) and units sold (secondary). Shows the first few; when there are more, the
 * header has a button to see all of them and to go back to the short list.
 */
export function AnalyticsTopProducts({ products }: AnalyticsTopProductsProps) {
  const t = useTranslations('store.analytics');
  const [showAll, setShowAll] = useState(false);

  const hasMore = products.length > ANALYTICS_TOP_PRODUCTS_VISIBLE;
  const visibleProducts = showAll ? products : products.slice(0, ANALYTICS_TOP_PRODUCTS_VISIBLE);

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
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
      <BaseCardContent>
        <div className="flex flex-col divide-y divide-border">
          {products.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {t('topProducts.noProducts')}
            </p>
          ) : (
            visibleProducts.map((product, index) => (
              <Item
                key={product.productId}
                layout="horizontal"
                size="sm"
                padding="md"
                icon={
                  product.imageUrl ? (
                    <Image
                      src={product.imageUrl}
                      alt={product.productName}
                      width={32}
                      height={32}
                      className="rounded-md object-cover size-8 shrink-0"
                    />
                  ) : (
                    <Package className="size-5 text-muted-foreground shrink-0" />
                  )
                }
                label={`${index + 1}. ${product.productName}`}
                description={`${product.totalUnits} ${t('topProducts.units')}`}
                suffix={
                  <span className="text-xs font-semibold tabular-nums text-foreground">
                    {formatCurrency(product.totalRevenue)}
                  </span>
                }
              />
            ))
          )}
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
