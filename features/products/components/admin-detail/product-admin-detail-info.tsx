'use client';

import { Copy, Edit } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { PRODUCT_CARD_ROW_MESSAGES, PRODUCT_STATUS_BADGE_VARIANTS, PRODUCT_STATUS_MESSAGES, PRODUCT_UI_MESSAGES } from '@/features/products/constants';
import type { ProductAdminDetailInfoProps } from '@/features/products/types/components';

/**
 * ProductAdminDetailInfo
 *
 * Right-column content for the admin product detail header section.
 * Shows SKU (with copy), edit link, product name, status badge, description, and flags.
 */
export function ProductAdminDetailInfo({ product }: ProductAdminDetailInfoProps) {
  const t = useTranslations();

  const primarySku = product.variants[0]?.sku ?? null;

  const handleCopySku = useCallback(async () => {
    if (primarySku) {
      await navigator.clipboard.writeText(primarySku);
    }
  }, [primarySku]);

  return (
    <div className="flex flex-col gap-4">
      {/* Top bar: SKU + edit button */}
      <div className="flex items-center justify-between gap-2">
        {primarySku ? (
          <div className="flex items-center gap-1.5">
            <Text size="2xs" as="span" className="font-mono">
              SKU-{primarySku}
            </Text>
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={handleCopySku}
              aria-label={t(PRODUCT_CARD_ROW_MESSAGES.COPY_SKU_ARIA)}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <Text size="2xs" as="span">—</Text>
        )}

        <Button size="sm" variant="outline" disabled>
          <Edit className="h-3.5 w-3.5" />
          {t(PRODUCT_CARD_ROW_MESSAGES.EDIT)}
        </Button>
      </div>

      {/* Product name */}
      <Typography variant="h3" as="p" weight="bold" className="leading-tight">
        {product.name}
      </Typography>

      {/* Status badge */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={PRODUCT_STATUS_BADGE_VARIANTS[product.status]} size="sm">
          {t(PRODUCT_STATUS_MESSAGES[product.status])}
        </Badge>

        {product.isNew && (
          <Badge variant="secondary" size="sm">
            {t(PRODUCT_UI_MESSAGES.NEW)}
          </Badge>
        )}
        {product.isFeatured && (
          <Badge variant="secondary" size="sm">
            {t(PRODUCT_UI_MESSAGES.FEATURED)}
          </Badge>
        )}
        {product.isOnSale && (
          <Badge variant="secondary" size="sm">
            {t(PRODUCT_UI_MESSAGES.ON_SALE)}
          </Badge>
        )}
      </div>

      {/* Description */}
      {product.description && (
        <Text size="xs" as="p" className="leading-relaxed">
          {product.description}
        </Text>
      )}

      {/* Brand */}
      {product.brand && (
        <Text size="2xs" as="p">
          <span className="font-medium text-foreground">{t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}:</span>{' '}
          {product.brand}
        </Text>
      )}

      {/* Variant count */}
      <Text size="2xs" as="p">
        {t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_COUNT, { count: product._count.variants })}
      </Text>
    </div>
  );
}
