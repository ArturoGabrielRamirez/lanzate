"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { INVENTORY_STATUS_MESSAGES } from "@/features/products/constants";
import type { VariantStockDisplayProps } from "@/features/products/types/variant-stock-display.types";
import { getInventoryStatus } from "@/features/products/utils";

/**
 * The stock of a variant as the variants table shows it: "Ilimitado" when it does not count its
 * stock, a badge when it is out or low, and the units (with the stock of each branch on hover)
 * otherwise. One piece for the desktop cell and the phone row.
 */
export function VariantStockDisplay({ variant }: VariantStockDisplayProps) {
  const t = useTranslations();
  const inventoryStatus = getInventoryStatus(variant.totalStock);

  if (!variant.isStockTracked) {
    return <span className="text-sm text-muted-foreground">{t(INVENTORY_STATUS_MESSAGES.UNLIMITED)}</span>;
  }

  if (inventoryStatus === "OUT_OF_STOCK") {
    return (
      <Badge variant="danger" size="sm">
        {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
      </Badge>
    );
  }

  if (inventoryStatus === "LOW_STOCK") {
    return (
      <Badge variant="outline" size="sm">
        {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)} ({variant.totalStock})
      </Badge>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-default text-sm text-foreground underline decoration-dotted">
            {variant.totalStock} uds.
          </span>
        </TooltipTrigger>
        {variant.inventory.length > 0 && (
          <TooltipContent side="left">
            <div className="flex flex-col gap-1">
              {variant.inventory.map((inv) => (
                <div key={inv.branchId} className="flex justify-between gap-4">
                  <span className="text-primary-foreground/80">{inv.branchName}</span>
                  <span className="font-medium">{inv.quantity} uds.</span>
                </div>
              ))}
            </div>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
