"use client";

import { useLocale, useTranslations } from "next-intl";

import { TimelineSteps } from "@/features/global/components/timeline";
import {
  PRODUCT_STATUS_CONFIG,
  PRODUCT_STEP_CONFIG,
} from "@/features/products/constants/product-timeline.constants";
import type { ProductTimelineFullProps } from "@/features/products/types/components";

export function ProductTimelineFull({
  allItems,
  productStatus,
  variantCount,
  totalStock,
}: ProductTimelineFullProps) {
  const t = useTranslations('products.timeline');
  const locale = useLocale();
  const lastPastIndex = allItems.reduce(
    (acc, item, idx) => (item.kind === "past" ? idx : acc),
    -1,
  );
  const firstFutureIndex = allItems.findIndex((item) => item.kind === "future");

  const statusCfg =
    PRODUCT_STATUS_CONFIG[productStatus] ?? PRODUCT_STATUS_CONFIG["DRAFT"]!;
  const statusLabel =
    productStatus === "ACTIVE" ? t('labelActive')
    : productStatus === "ARCHIVED" ? t('labelArchived')
    : t('labelDraft');

  const steps = allItems.map((item, i) => {
    const isFuture = item.kind === "future";
    const isNextStep = isFuture && allItems[i - 1]?.kind === "past";
    const shouldPulse = firstFutureIndex !== -1 ? isNextStep : i === lastPastIndex;
    const cfg = PRODUCT_STEP_CONFIG[item.type];

    const itemLabel =
      item.type === "CREATED" ? t('labelCreated')
      : item.type === "STATUS"
        ? (productStatus === "ACTIVE" ? t('labelActive')
          : productStatus === "ARCHIVED" ? t('labelArchived')
          : t('labelDraft'))
      : item.kind === "past" ? t('labelStockAvailable') : t('labelNoStock');

    const description =
      item.type === "CREATED"
        ? item.kind === "past" && item.createdAt
          ? formatTimelineDate(item.createdAt, locale)
          : t('descPending')
        : item.kind === "past"
          ? t('descUpToDate')
          : t('descPending');

    return {
      id: item.id,
      future: isFuture,
      dimmed: isFuture && !isNextStep,
      pulse: shouldPulse,
      icon: cfg.icon,
      iconVariant: item.iconVariant,
      value: itemLabel,
      description,
    };
  });

  return (
    <TimelineSteps
      summary={{
        icon: statusCfg.icon,
        iconVariant: statusCfg.iconVariant,
        value: statusLabel,
        description: t('variantsSummary', { variantCount, totalStock }),
      }}
      steps={steps}
    />
  );
}

function formatTimelineDate(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
