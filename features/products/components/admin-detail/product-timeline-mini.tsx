"use client";

import * as motion from "motion/react-client";
import React from "react";

import { BaseCardContent } from "@/features/global/components/base-card";
import { itemIconContainerVariants } from "@/features/global/components/item/item-variants";
import { PRODUCT_STEP_CONFIG } from "@/features/products/constants/product-timeline.constants";
import type { ProductTimelineMiniProps } from "@/features/products/types/components";
import { cn } from "@/features/shadcn/utils/cn";

export function ProductTimelineMini({ allItems }: ProductTimelineMiniProps) {
  const lastPastIndex = allItems.reduce(
    (acc, item, idx) => (item.kind === "past" ? idx : acc),
    -1,
  );
  const firstFutureIndex = allItems.findIndex((item) => item.kind === "future");

  return (
    <BaseCardContent className="p-0">
      <div className="flex items-center gap-1.5 overflow-hidden py-2 px-1">
        {allItems.map((item, i) => {
          const isLast = i === allItems.length - 1;
          const isFuture = item.kind === "future";
          const isLatestPast = i === lastPastIndex;
          const isNextStep = isFuture && allItems[i - 1]?.kind === "past";
          const shouldPulse =
            firstFutureIndex !== -1 ? isNextStep : isLatestPast;

          const cfg = PRODUCT_STEP_CONFIG[item.type];

          return (
            <React.Fragment key={item.id}>
              <motion.div
                className={cn(
                  itemIconContainerVariants({
                    size: "sm",
                    iconVariant: item.iconVariant,
                  }),
                  isFuture && (isNextStep ? "opacity-70" : "opacity-30"),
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
              {!isLast && (
                <div
                  className={cn(
                    "h-px w-4 shrink-0",
                    isFuture
                      ? "border-t border-dashed border-border/40"
                      : "bg-border/60",
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </BaseCardContent>
  );
}
