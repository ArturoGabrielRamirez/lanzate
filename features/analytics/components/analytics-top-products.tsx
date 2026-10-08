import { Package, Trophy } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import type { AnalyticsTopProductsProps } from '@/features/analytics/types';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * Analytics Top Products
 *
 * Server component — receives pre-fetched top products data as props.
 * Renders a ranked list of up to 10 products with thumbnail, name,
 * revenue (primary metric), and units sold (secondary).
 */
export async function AnalyticsTopProducts({ products }: AnalyticsTopProductsProps) {
  const t = await getTranslations('store.analytics');

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<Trophy className="size-4" />}
        title={t('topProducts.title')}
      />
      <BaseCardContent>
        <div className="flex flex-col divide-y divide-border">
          {products.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted-foreground">
              {t('topProducts.noProducts')}
            </p>
          ) : (
            products.map((product, index) => (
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
