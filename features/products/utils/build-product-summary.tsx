import { Building2, Layers, Tag } from 'lucide-react';

import type { DetailSummaryBadge, DetailSummaryCardProps } from '@/features/global/types/detail-summary-card.types';
import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatSummaryDate } from '@/features/global/utils/format-summary-date';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_SUMMARY_MESSAGES,
  PRODUCT_UI_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
} from '@/features/products/constants';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';
import { productStatusBadgeVariant } from '@/features/products/utils/product-status-display';

/** An amount without its `,00`: a range reads "$ 12.000 – $ 15.500", and cents only show when they are not zero. */
const withoutZeroCents = (amount: number) => formatCurrency(amount).replace(/,00$/, '');

/**
 * Props of the summary card at the top of the product detail. `t` is the root translator
 * (the message constants hold the full keys). Brand, variants and branches with stock always show; what is
 * missing says so, greyed ("no brand", "no description").
 */
export function buildProductSummary(product: AdminProductDetail, t: Translate): DetailSummaryCardProps {
  const badges: DetailSummaryBadge[] = [
    { label: t(PRODUCT_STATUS_MESSAGES[product.status]), variant: productStatusBadgeVariant(product.status) },
  ];
  if (product.isFeatured) badges.push({ label: t(PRODUCT_UI_MESSAGES.FEATURED), variant: 'muted' });
  if (product.isNew) badges.push({ label: t(PRODUCT_UI_MESSAGES.NEW), variant: 'muted' });
  if (product.tracksExpiry) badges.push({ label: t(PRODUCT_SUMMARY_MESSAGES.EXPIRY_BADGE), variant: 'warning' });

  const { min, max } = product.priceRange;
  const single = splitCurrencyDecimals(formatCurrency(min));

  return {
    tag: t(PRODUCT_SUMMARY_MESSAGES.TAG),
    rev: t(PRODUCT_SUMMARY_MESSAGES.CREATED, { date: formatSummaryDate(product.createdAt) }),
    title: product.name,
    subtitle: product.description?.trim() || t('global.detailsCard.noDescription'),
    chip: product.isDigital ? t(PRODUCT_UI_MESSAGES.DIGITAL) : t(PRODUCT_DETAIL_MESSAGES.PHYSICAL),
    badges,
    meta: [
      product.brand
        ? { icon: <Tag />, label: t(PRODUCT_CARD_ROW_MESSAGES.BRAND), value: product.brand }
        : { icon: <Tag />, value: t(PRODUCT_CARD_ROW_MESSAGES.NO_BRAND), muted: true },
      {
        icon: <Layers />,
        value: t(PRODUCT_SUMMARY_MESSAGES.VARIANTS, { count: product.variants.length }),
        muted: product.variants.length === 0,
      },
      {
        icon: <Building2 />,
        value: t(PRODUCT_SUMMARY_MESSAGES.BRANCHES_WITH_STOCK, { count: product.branchCount }),
        muted: product.branchCount === 0,
      },
    ],
    figures: [
      ...(product.variants.length === 0
        ? []
        : [
            min === max
              ? { label: t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL), value: single.main, suffix: single.decimals || undefined }
              : {
                  label: t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL),
                  value: withoutZeroCents(min),
                  suffix: `– ${withoutZeroCents(max)}`,
                },
          ]),
      product.hasTrackedStock
        ? {
            label: t(PRODUCT_DETAIL_MESSAGES.TOTAL_STOCK),
            value: String(product.totalStock),
            suffix: 'u.',
            caption:
              product.unlimitedVariantCount > 0
                ? t(INVENTORY_STATUS_MESSAGES.ALSO_UNLIMITED, { count: product.unlimitedVariantCount })
                : undefined,
          }
        : { label: t(PRODUCT_DETAIL_MESSAGES.TOTAL_STOCK), value: t(INVENTORY_STATUS_MESSAGES.UNLIMITED) },
    ],
  };
}
