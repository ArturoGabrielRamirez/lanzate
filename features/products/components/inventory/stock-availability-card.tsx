"use client";

import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { Text } from "@/features/global/components/typography/text/text";
import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion";
import { LOW_STOCK_DEFAULT_THRESHOLD } from "@/features/products/constants";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { cn } from "@/features/shadcn/utils/cn";

interface StockAvailabilityCardProps {
  /** Current stock at the resolved source branch/variant pair */
  stock: number;
  /** True while the stock lookup is in flight */
  isLoading: boolean;
}

/**
 * StockAvailabilityCard
 *
 * Shared 3-state (healthy / low / out of stock) visual used by every
 * stock-transfer form once a source branch + variant are both known.
 */
export function StockAvailabilityCard({ stock, isLoading }: StockAvailabilityCardProps) {
  const t = useTranslations("products.inventory.transfer");
  const prefersReducedMotion = useReducedMotion();

  const isOutOfStock = !isLoading && stock === 0;
  const isLowStock = !isLoading && stock > 0 && stock <= LOW_STOCK_DEFAULT_THRESHOLD;
  const isHealthyStock = !isLoading && stock > LOW_STOCK_DEFAULT_THRESHOLD;

  return (
    <motion.div
      initial={prefersReducedMotion ? {} : { opacity: 0, height: 0 }}
      animate={prefersReducedMotion ? {} : { opacity: 1, height: "auto" }}
      exit={prefersReducedMotion ? {} : { opacity: 0, height: 0 }}
      className={cn(
        "overflow-hidden rounded-xl border-2 p-4 transition-all duration-300",
        isHealthyStock &&
          "border-emerald-200 bg-linear-to-br from-emerald-50/50 to-emerald-100/30 dark:border-emerald-900/50 dark:from-emerald-950/20 dark:to-emerald-900/10",
        isLowStock &&
          "border-amber-200 bg-linear-to-br from-amber-50/50 to-amber-100/30 dark:border-amber-900/50 dark:from-amber-950/20 dark:to-amber-900/10",
        isOutOfStock &&
          "border-destructive/40 bg-linear-to-br from-destructive/10 to-destructive/5 dark:border-destructive/40 dark:from-destructive/15 dark:to-destructive/5"
      )}
    >
      {isLoading ? (
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-muted/50">
            <Spinner size="md" className="text-muted-foreground" />
          </div>
          <Skeleton className="h-6 w-32" />
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex size-10 items-center justify-center rounded-xl",
                  isHealthyStock && "bg-emerald-500 text-white",
                  isLowStock &&
                    "border-2 border-amber-500 bg-transparent text-amber-600 dark:text-amber-400",
                  isOutOfStock && "bg-destructive text-white"
                )}
              >
                {isHealthyStock ? (
                  <CheckCircle2 className="size-5" />
                ) : (
                  <AlertCircle className="size-5" />
                )}
              </div>

              <div>
                <motion.p
                  key={stock}
                  initial={prefersReducedMotion ? {} : { scale: 1.2, opacity: 0 }}
                  animate={prefersReducedMotion ? {} : { scale: 1, opacity: 1 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    "text-2xl font-bold tabular-nums leading-none",
                    isHealthyStock && "text-emerald-700 dark:text-emerald-400",
                    isLowStock && "text-amber-700 dark:text-amber-400",
                    isOutOfStock && "text-destructive dark:text-destructive"
                  )}
                >
                  {stock}
                </motion.p>
                <Text size="caption" className="mt-1">
                  {stock === 1 ? t("unitSingular") : t("unitPlural")}
                </Text>
              </div>
            </div>

            <Badge variant={isOutOfStock ? "danger" : isLowStock ? "warning" : "success"}>
              {isOutOfStock ? t("noStockToTransfer") : isLowStock ? t("lowStock") : t("available")}
            </Badge>
          </div>

          {isOutOfStock && (
            <Text size="xs" tone="destructive" weight="medium">{t("noStockMessage")}</Text>
          )}
        </div>
      )}
    </motion.div>
  );
}
