'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import type { CropCoords } from '@/features/global/types/media.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_STATUS_MESSAGES } from '@/features/products/constants';
import type { ProductCardDefaultProps } from '@/features/products/types/components';
import { isStockTracked } from '@/features/products/utils/is-stock-tracked';
import { Link } from '@/i18n/navigation';

import type { ProductImage } from '@prisma/client';

/**
 * Derives CropCoords from a ProductImage's five nullable float columns.
 * Returns undefined when any column is null (legacy image → no transform).
 */
function resolveCropCoords(image: ProductImage): CropCoords | undefined {
  const { cropX, cropY, cropWidth, cropHeight, cropScale } = image;
  if (
    cropX == null ||
    cropY == null ||
    cropWidth == null ||
    cropHeight == null ||
    cropScale == null
  ) {
    return undefined;
  }
  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight, scale: cropScale };
}

export function ProductCardDefault({ product, subdomain }: ProductCardDefaultProps) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);

  const startingPrice = product.variants.length > 0
    ? Math.min(...product.variants.map((variant) => Number(variant.price)))
    : null;
  // Only the variants that count their stock add to the total; none of them = unlimited
  const trackedVariants = product.variants.filter((variant) =>
    isStockTracked({ productTrackInventory: product.trackInventory, variantTrackInventory: variant.trackInventory }),
  );
  const totalStock = trackedVariants.reduce((sum, variant) => sum + variant.totalStock, 0);

  const primaryImage = product.images?.find((img) => img.isPrimary) ?? product.images?.[0];

  return (
    <BaseCard
      layout="column"
      size="md"
      rounded="md"
      padding="none"
      grainy
      hover="muted"
      divided
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className="overflow-hidden h-full"
    >
      <BaseCardHeader
        icon={(
          <Avatar
            shape="square"
            src={primaryImage?.url ?? ''}
            alt={product.name}
            fallback={<Package className="h-5 w-5 text-muted-foreground" />}
            cropCoords={primaryImage ? resolveCropCoords(primaryImage) : undefined}
          />
        )}
        title={(
          <Link
            href={`/stores/${subdomain}/products/${product.id}`}
            className="line-clamp-1 text-sm font-semibold hover:underline"
          >
            {product.name}
          </Link>
        )}
        description={product.brand || t('products.cardRow.noBrand')}
        action={(
          <span className="text-sm font-semibold">
            {startingPrice === null ? '—' : formatCurrency(startingPrice)}
          </span>
        )}
      />
      <BaseCardContent className="flex items-center gap-2">
        <Badge variant="outline" size="sm">
          {t(PRODUCT_STATUS_MESSAGES[product.status])}
        </Badge>
      </BaseCardContent>
      <BaseCardExpandable>
        <div className="flex items-center justify-between px-4 py-3 border-t border-border/50 text-xs text-muted-foreground">
          <span>{t('products.cardRow.variantsCount', { count: product.variants.length })}</span>
          <span>
            {trackedVariants.length === 0
              ? t(INVENTORY_STATUS_MESSAGES.UNLIMITED)
              : t('products.detail.unitCount', { count: totalStock })}
          </span>
        </div>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        <ViewDetailsButton href={`/stores/${subdomain}/products/${product.id}`} />
        <ExpandToggleButton
          variant="outline"
          isExpanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
          aria-label={expanded ? t('products.cardRow.collapseAria') : t('products.cardRow.expandAria')}
        />
      </BaseCardFooter>
    </BaseCard>
  );
}
