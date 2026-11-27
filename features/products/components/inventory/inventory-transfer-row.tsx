"use client";

import { ArrowRightLeft, ChevronDown, Package } from "lucide-react";
import NextImage from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import React, { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { TransferStockDialog } from "@/features/products/components/inventory/transfer-stock-dialog";
import type { InventoryTransferRowProps } from "@/features/products/types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * InventoryTransferRow Component
 *
 * Single inventory row using BaseCard with layout="row".
 * Displays variant information with stock per branch and transfer action.
 */
export function InventoryTransferRow({
  variant,
  branches,
  storeId,
  totalStock,
  gridTemplateColumns,
}: InventoryTransferRowProps) {
  const t = useTranslations("products.inventory");
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);

  const toggleExpanded = React.useCallback(() => {
    setExpanded((prev) => !prev);
  }, []);

  // Get stock for a specific branch
  const getStockForBranch = (branchId: string) => {
    const inventory = variant.inventory.find((inv) => inv.branchId === branchId);
    return inventory?.quantity ?? 0;
  };

  // Get stock badge variant
  const getStockBadgeVariant = (stock: number) => {
    if (stock === 0) return "destructive";
    if (stock < 10) return "secondary";
    return "default";
  };

  // Primary image
  const primaryImage = variant.product.images.find((img) => img.isPrimary);
  const imageUrl = primaryImage?.url || "/placeholder-product.png";
  const imageAlt = primaryImage?.altText || variant.product.name;

  // Refresh after transfer
  const handleTransferComplete = () => {
    router.refresh();
  };

  return (
    <BaseCard layout="row" divided expanded={expanded} onExpandedChange={setExpanded}>
      <BaseCardContent
        className="grid grid-cols-1 gap-4 items-center md:grid-cols-(--inv-grid)"
        style={{ ["--inv-grid" as string]: gridTemplateColumns } as React.CSSProperties}
      >
        {/* Column 1: Product info with image */}
        <div className="flex items-center gap-3">
          <div className="relative size-12 shrink-0 overflow-hidden rounded border">
            <NextImage
              src={imageUrl}
              alt={imageAlt}
              fill
              className="object-cover"
              sizes="48px"
            />
          </div>
          <div className="min-w-0 flex-1">
            <Text size="inherit" tone="inherit" truncate weight="medium">{variant.product.name}</Text>
            {variant.name && (
              <Text size="xs" truncate>
                {variant.name}
              </Text>
            )}
          </div>
          {/* Mobile: expand button */}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleExpanded}
            className="md:hidden"
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform",
                expanded && "rotate-180"
              )}
            />
          </Button>
        </div>

        {/* Column 2: SKU */}
        <div className="text-sm text-muted-foreground md:block hidden">
          {variant.sku || "—"}
        </div>

        {/* Columns 3-N: Stock per branch (desktop only) */}
        {branches.map((branch) => {
          const stock = getStockForBranch(branch.id);
          return (
            <div
              key={branch.id}
              className="hidden md:flex justify-center"
            >
              <Badge variant={getStockBadgeVariant(stock)}>
                {stock}
              </Badge>
            </div>
          );
        })}

        {/* Column N+1: Total stock */}
        <div className="hidden md:flex justify-center">
          <Badge variant="outline" className="font-semibold">
            {totalStock}
          </Badge>
        </div>

        {/* Column N+2: Actions */}
        <BaseCardFooter className="md:justify-end justify-start">
          {branches.length > 1 ? (
            <TransferStockDialog
              context={{ type: "variant", variantId: variant.id, variantLabel: variant.sku ?? "" }}
              storeId={storeId}
              onTransferComplete={handleTransferComplete}
              trigger={
                <Button variant="outline" size="sm">
                  <ArrowRightLeft className="size-4" />
                  <span className="hidden sm:inline">
                    {t("transferLabel", { defaultValue: "Transfer" })}
                  </span>
                </Button>
              }
            />
          ) : (
            <Button variant="ghost" size="sm" disabled>
              <Package className="size-4" />
              <span className="hidden sm:inline">
                {t("noBranches", { defaultValue: "No branches" })}
              </span>
            </Button>
          )}
        </BaseCardFooter>
      </BaseCardContent>

      {/* Expandable section (mobile) */}
      <BaseCardExpandable>
        <div className="bg-muted/30 p-4 space-y-3">
          {/* SKU (mobile) */}
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {t("sku", { defaultValue: "SKU" })}:
            </span>
            <span className="font-medium">{variant.sku || "—"}</span>
          </div>

          {/* Stock per branch (mobile) */}
          <div className="space-y-2">
            <Text size="xs" tone="inherit" weight="medium">
              {t("stockByBranch", { defaultValue: "Stock by Branch" })}:
            </Text>
            <div className="grid grid-cols-2 gap-2">
              {branches.map((branch) => {
                const stock = getStockForBranch(branch.id);
                return (
                  <div
                    key={branch.id}
                    className="flex items-center justify-between rounded-md border bg-card p-2"
                  >
                    <span className="text-sm">
                      {branch.name}
                      {branch.isMain && (
                        <span className="ml-1 text-xs text-primary">★</span>
                      )}
                    </span>
                    <Badge variant={getStockBadgeVariant(stock)} size="sm">
                      {stock}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Total stock (mobile) */}
          <div className="flex items-center justify-between border-t pt-2 text-sm font-medium">
            <span>{t("total", { defaultValue: "Total" })}:</span>
            <Badge variant="outline">{totalStock}</Badge>
          </div>
        </div>
      </BaseCardExpandable>
    </BaseCard>
  );
}
