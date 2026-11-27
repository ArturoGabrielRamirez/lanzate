"use client";

import * as motion from "motion/react-client";
import { useLocale, useTranslations } from "next-intl";

import { BaseCardContent } from "@/features/global/components/base-card";
import {
  Item,
  itemIconContainerVariants,
} from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import {
  PRODUCT_STATUS_CONFIG,
  PRODUCT_STATUS_LABEL,
  PRODUCT_STEP_CONFIG,
} from "@/features/products/constants/product-timeline.constants";
import type { ProductTimelineFullProps } from "@/features/products/types/components";
import { cn } from "@/features/shadcn/utils/cn";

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

  return (
    <div className="grid grid-cols-[160px_1fr]">
      {/* Left: compact status summary */}
      <BaseCardContent className="flex items-center justify-center py-4 border-r border-border/50">
        <Item
          layout="vertical"
          size="md"
          variant="ghost"
          padding="none"
          icon={statusCfg.icon}
          iconVariant={statusCfg.iconVariant}
          label={statusLabel}
          description={t('variantsSummary', { variantCount, totalStock })}
          className="w-full"
        />
      </BaseCardContent>

      {/* Right: horizontal timeline */}
      <BaseCardContent className="flex flex-row items-start py-5 overflow-x-auto overflow-y-hidden scrollbar-none">
        {allItems.map((item, i) => {
          const isFirst = i === 0;
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === "future";
          const isLatestPast = i === lastPastIndex;
          const isNextStep = isFuture && allItems[i - 1]?.kind === "past";
          const shouldPulse =
            firstFutureIndex !== -1 ? isNextStep : isLatestPast;

          const connectorLeftDashed =
            isFuture || (i > 0 && allItems[i - 1]!.kind === "future");
          const connectorRightDashed =
            !isLast && (isFuture || allItems[i + 1]!.kind === "future");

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

          return (
            <div
              key={item.id}
              className={cn(
                "flex-1 flex flex-col items-center min-w-[80px]",
                isFuture && (isNextStep ? "opacity-70" : "opacity-30"),
              )}
            >
              {/* Connector + icon row */}
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    "flex-1 h-px",
                    isFirst
                      ? "invisible"
                      : connectorLeftDashed
                        ? "border-t border-dashed border-border/40"
                        : "bg-border/60",
                  )}
                />
                <motion.div
                  className={cn(
                    itemIconContainerVariants({
                      size: "sm",
                      iconVariant: item.iconVariant,
                    }),
                    "shrink-0",
                    shouldPulse && "relative z-10",
                  )}
                  animate={shouldPulse ? { scale: [1, 1.15, 1] } : {}}
                  transition={
                    shouldPulse
                      ? { duration: 2, repeat: Infinity, ease: "easeInOut" }
                      : {}
                  }
                >
                  {shouldPulse && (
                    <motion.div
                      className={cn(
                        "absolute inset-0 rounded-md -z-10",
                        item.iconVariant === "warning"
                          ? "bg-yellow-500/20"
                          : item.iconVariant === "destructive"
                            ? "bg-red-500/20"
                            : item.iconVariant === "info"
                              ? "bg-blue-500/20"
                              : item.iconVariant === "primary"
                                ? "bg-primary/20"
                                : item.iconVariant === "muted"
                                  ? "bg-muted-foreground/20"
                                  : "bg-green-500/20",
                      )}
                      animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0, 0.3] }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                    />
                  )}
                  {cfg.icon}
                </motion.div>
                <div
                  className={cn(
                    "flex-1 h-px",
                    isLast
                      ? "invisible"
                      : connectorRightDashed
                        ? "border-t border-dashed border-border/40"
                        : "bg-border/60",
                  )}
                />
              </div>

              {/* Label + date */}
              <div className="mt-2 px-1 text-center">
                <span className="block text-xs font-medium leading-tight">
                  {itemLabel}
                </span>
                <Text as="span" size="2xs" className="block mt-0.5 leading-tight">
                  {description}
                </Text>
              </div>
            </div>
          );
        })}
      </BaseCardContent>
    </div>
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
