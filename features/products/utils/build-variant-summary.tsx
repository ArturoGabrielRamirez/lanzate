import { AlertTriangle, Building2, CircleX } from 'lucide-react';

import { CopyButton } from '@/features/global/components/button/copy-button';
import type { DetailSummaryBadge, DetailSummaryCardProps } from '@/features/global/types/detail-summary-card.types';
import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';
import {
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
  VARIANT_SUMMARY_MAX_VALUES_WITH_PRODUCT_TITLE,
  VARIANT_SUMMARY_MESSAGES,
} from '@/features/products/constants';
import type { AdminVariantDetail } from '@/features/products/types/product-detail.types';
import { getInventoryStatus } from '@/features/products/utils/get-inventory-status';
import { productStatusBadgeVariant } from '@/features/products/utils/product-status-display';

/**
 * Props of the summary card at the top of the variant detail. `t` is the root translator
 * (the message constants hold the full keys). The cost is left out when the variant has none; the branch counts always show (greyed at 0).
 */
export function buildVariantSummary(variant: AdminVariantDetail, t: Translate): DetailSummaryCardProps {
  const values = variant.attributeValues.map((attributeValue) => attributeValue.value);
  const valuesAsTitle = values.length > VARIANT_SUMMARY_MAX_VALUES_WITH_PRODUCT_TITLE;

  // An unlimited variant never runs low or out, whatever its rows say
  const lowBranches = variant.isStockTracked
    ? variant.inventory.filter((row) => getInventoryStatus(row.quantity) === 'LOW_STOCK').length
    : 0;
  const outBranches = variant.isStockTracked
    ? variant.inventory.filter((row) => getInventoryStatus(row.quantity) === 'OUT_OF_STOCK').length
    : 0;

  const badges: DetailSummaryBadge[] = [
    { label: t(PRODUCT_STATUS_MESSAGES[variant.product.status]), variant: productStatusBadgeVariant(variant.product.status) },
  ];
  if (variant.isStockTracked) {
    if (variant.totalStock === 0) {
      badges.push({ label: t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK), variant: 'danger' });
    } else if (lowBranches > 0 || getInventoryStatus(variant.totalStock) === 'LOW_STOCK') {
      badges.push({ label: t(INVENTORY_STATUS_MESSAGES.LOW_STOCK), variant: 'warning' });
    }
  }

  const price = splitCurrencyDecimals(formatCurrency(variant.price));
  const cost = variant.cost === null ? null : splitCurrencyDecimals(formatCurrency(variant.cost));
  const marginPercent =
    variant.cost !== null && variant.price > 0
      ? Math.round(((variant.price - variant.cost) / variant.price) * 100)
      : null;

  return {
    tag: t(VARIANT_SUMMARY_MESSAGES.TAG),
    rev: variant.barcode ? (
      <>
        {t(VARIANT_DETAIL_MESSAGES.BARCODE_LABEL)} {variant.barcode}{' '}
        <CopyButton value={variant.barcode} variant="outline" size="icon-xs" />
      </>
    ) : (
      t(VARIANT_DETAIL_MESSAGES.NO_BARCODE)
    ),
    title: valuesAsTitle ? values.join(' / ') : variant.product.name,
    titleAccent: !valuesAsTitle && values.length > 0 ? values.join(' / ') : undefined,
    // The SKU is always in the subtitle (never in the strip); with the combination as the title the product name goes with it
    subtitle: (
      <>
        {valuesAsTitle ? `${variant.product.name} · ` : null}SKU {variant.sku}{' '}
        <CopyButton value={variant.sku} variant="outline" size="icon-xs" />
      </>
    ),
    badges,
    meta: [
      {
        icon: <Building2 />,
        value: t(VARIANT_SUMMARY_MESSAGES.BRANCHES, { count: variant.inventory.length }),
        muted: variant.inventory.length === 0,
      },
      {
        icon: <AlertTriangle />,
        value: t(VARIANT_SUMMARY_MESSAGES.LOW_BRANCHES, { count: lowBranches }),
        muted: lowBranches === 0,
      },
      {
        icon: <CircleX />,
        value: t(VARIANT_SUMMARY_MESSAGES.OUT_BRANCHES, { count: outBranches }),
        muted: outBranches === 0,
      },
    ],
    figures: [
      { label: t(VARIANT_DETAIL_MESSAGES.PRICE_LABEL), value: price.main, suffix: price.decimals || undefined },
      ...(cost
        ? [
            {
              label: t(VARIANT_DETAIL_MESSAGES.COST_LABEL),
              value: cost.main,
              suffix: cost.decimals || undefined,
              caption: marginPercent === null ? undefined : t(VARIANT_SUMMARY_MESSAGES.MARGIN, { percent: marginPercent }),
            },
          ]
        : []),
      variant.isStockTracked
        ? { label: t(VARIANT_SUMMARY_MESSAGES.TOTAL_STOCK), value: String(variant.totalStock), suffix: 'u.' }
        : { label: t(VARIANT_SUMMARY_MESSAGES.TOTAL_STOCK), value: t(INVENTORY_STATUS_MESSAGES.UNLIMITED) },
    ],
  };
}
