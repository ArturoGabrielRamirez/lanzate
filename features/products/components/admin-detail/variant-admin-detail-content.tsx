'use client';

import { ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_CARD_ROW_MESSAGES, VARIANT_DETAIL_MESSAGES } from '@/features/products/constants';
import type { VariantAdminDetailContentProps } from '@/features/products/types/components';

function getInventoryStatus(stock: number) {
  if (stock === 0) return 'OUT_OF_STOCK';
  if (stock < 10) return 'LOW_STOCK';
  return 'IN_STOCK';
}

/**
 * VariantAdminDetailContent
 *
 * Minimal read-only view for an admin variant detail page.
 * Shows: variant header, total stock, per-branch breakdown, parent product reference.
 */
export function VariantAdminDetailContent({ variant, productId, subdomain }: VariantAdminDetailContentProps) {
  const t = useTranslations();
  const router = useRouter();

  const variantLabel =
    variant.attributeValues.length > 0
      ? variant.attributeValues.map((av) => `${av.attribute.name}: ${av.value}`).join(' / ')
      : variant.sku;

  const inventoryStatus = getInventoryStatus(variant.totalStock);
  const productHref = `/stores/${subdomain}/products/${productId}`;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <Typography variant="h2" as="h1" weight="bold">
          {variantLabel}
        </Typography>
        <div className="flex flex-wrap items-center gap-2">
          <Text size="2xs" as="span" className="font-mono text-muted-foreground">
            SKU: {variant.sku}
          </Text>
          {variant.barcode && (
            <Text size="2xs" as="span" className="font-mono text-muted-foreground">
              {t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: {variant.barcode}
            </Text>
          )}
        </div>
      </div>

      {/* Stock summary */}
      <BaseCard variant="default" size="sm">
        <BaseCardHeader
          title={t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })}
          description={
            inventoryStatus === 'OUT_OF_STOCK'
              ? t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)
              : inventoryStatus === 'LOW_STOCK'
                ? t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)
                : undefined
          }
        />
        <BaseCardContent className="flex items-center">
          {inventoryStatus === 'OUT_OF_STOCK' ? (
            <Badge variant="destructive" size="sm">{t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}</Badge>
          ) : inventoryStatus === 'LOW_STOCK' ? (
            <Badge variant="secondary" size="sm">{t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}</Badge>
          ) : (
            <Badge variant="default" size="sm">{t(INVENTORY_STATUS_MESSAGES.IN_STOCK)}</Badge>
          )}
        </BaseCardContent>
      </BaseCard>

      {/* Per-branch breakdown */}
      {variant.inventory.length > 0 && (
        <div className="flex flex-col gap-2">
          <Text size="xs" as="h2" className="font-semibold text-foreground">
            {t(VARIANT_DETAIL_MESSAGES.STOCK_BY_BRANCH_TITLE)}
          </Text>
          <div className="flex flex-col gap-2">
            {variant.inventory.map((inv) => {
              const branchStatus = getInventoryStatus(inv.quantity);
              return (
                <BaseCard key={inv.branchId} variant="default" size="sm">
                  <BaseCardHeader
                    title={
                      <span className="flex items-center gap-2">
                        {inv.branchName}
                        {inv.isMain && (
                          <Badge variant="secondary" size="sm">{t(VARIANT_DETAIL_MESSAGES.MAIN_BRANCH_BADGE)}</Badge>
                        )}
                      </span>
                    }
                    description={t(VARIANT_DETAIL_MESSAGES.LOW_STOCK_THRESHOLD, { threshold: inv.lowStockThreshold })}
                  />
                  <BaseCardContent className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                      {t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: inv.quantity })}
                    </span>
                    {branchStatus === 'OUT_OF_STOCK' && (
                      <Badge variant="destructive" size="sm">{t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}</Badge>
                    )}
                    {branchStatus === 'LOW_STOCK' && (
                      <Badge variant="secondary" size="sm">{t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}</Badge>
                    )}
                  </BaseCardContent>
                </BaseCard>
              );
            })}
          </div>
        </div>
      )}

      {/* Parent product reference */}
      <BaseCard variant="default" size="sm">
        <BaseCardHeader
          title={t(VARIANT_DETAIL_MESSAGES.PARENT_PRODUCT_TITLE)}
          description={variant.product.name}
        />
        <BaseCardContent className="flex items-center">
          <Button
            variant="outline"
            size="sm"
            startIcon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => router.push(productHref)}
          >
            {t(VARIANT_DETAIL_MESSAGES.VIEW_PRODUCT_BUTTON)}
          </Button>
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}
