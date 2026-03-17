"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Package } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";
import { useMemo } from "react";

import { InventoryTransferRow } from "@/features/products/components/inventory/inventory-transfer-row";
import type { VariantWithInventory, BranchInfo } from "@/features/products/types/inventory.types";
import { Input } from "@/features/shadcn/components/ui/input";


// Animation variants
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.3,
      ease: [0.4, 0, 0.2, 1],
    },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: {
      duration: 0.2,
      ease: "easeIn",
    },
  },
};

interface InventoryListContainerProps {
  variants: VariantWithInventory[];
  branches: BranchInfo[];
  storeId: string;
}

/**
 * InventoryListContainer Component
 *
 * Client component that displays inventory for all variants across branches.
 * Allows searching and transferring inventory between branches.
 */
export function InventoryListContainer({
  variants,
  branches,
  storeId,
}: InventoryListContainerProps) {
  const t = useTranslations("products.inventory");

  // Search state
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withDefault("")
  );

  // Filter variants by search
  const filteredVariants = useMemo(() => {
    if (!search) return variants;

    const searchLower = search.toLowerCase();
    return variants.filter(
      (variant) =>
        variant.product.name.toLowerCase().includes(searchLower) ||
        variant.name?.toLowerCase().includes(searchLower) ||
        variant.sku?.toLowerCase().includes(searchLower)
    );
  }, [variants, search]);

  // Grid template shared between header and rows
  const gridTemplateColumns = `2fr 1fr ${branches.map(() => "1fr").join(" ")} 100px 120px`;

  // Calculate total stock for a variant
  const getTotalStock = (variant: VariantWithInventory) => {
    return variant.inventory.reduce((sum, inv) => sum + inv.quantity, 0);
  };

  return (
    <div className="flex w-full flex-col gap-6 grow">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Package className="size-5 text-muted-foreground" />
          <h2 className="text-xl font-semibold">
            {t("title", { defaultValue: "Inventory Management" })}
          </h2>
        </div>

        <Input
          type="search"
          placeholder={t("searchPlaceholder", {
            defaultValue: "Search products, variants, SKU...",
          })}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:w-64"
        />
      </div>

      {/* Empty state */}
      {filteredVariants.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <Package className="size-12 text-muted-foreground/50" />
          <p className="mt-4 text-sm text-muted-foreground">
            {search
              ? t("noResults", {
                  defaultValue: "No products match your search",
                })
              : t("noInventory", {
                  defaultValue: "No inventory found",
                })}
          </p>
        </div>
      )}

      {/* Inventory list */}
      {filteredVariants.length > 0 && (
        <>
          {/* Column header (desktop) */}
          <div
            className="hidden md:grid gap-4 rounded-lg bg-muted/40 px-4 py-3 text-sm font-medium text-muted-foreground"
            style={{ gridTemplateColumns }}
          >
            <div>{t("product", { defaultValue: "Product" })}</div>
            <div>{t("sku", { defaultValue: "SKU" })}</div>
            {branches.map((branch) => (
              <div key={branch.id} className="text-center">
                {branch.name}
                {branch.isMain && (
                  <span className="ml-1 text-xs text-primary">★</span>
                )}
              </div>
            ))}
            <div className="text-center">
              {t("total", { defaultValue: "Total" })}
            </div>
            <div className="text-right">
              {t("actions", { defaultValue: "Actions" })}
            </div>
          </div>

          {/* Rows with animation */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-2"
          >
            <AnimatePresence mode="popLayout">
              {filteredVariants.map((variant) => (
                <motion.div
                  key={variant.id}
                  variants={itemVariants}
                  layout
                >
                  <InventoryTransferRow
                    variant={variant}
                    branches={branches}
                    storeId={storeId}
                    totalStock={getTotalStock(variant)}
                    gridTemplateColumns={gridTemplateColumns}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>

          {/* Summary */}
          <div className="flex items-center justify-between rounded-lg border bg-muted/20 px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              {t("totalVariants", {
                count: filteredVariants.length,
                defaultValue: `${filteredVariants.length} variant(s)`,
              })}
            </span>
            <span className="font-medium">
              {t("totalStock", {
                count: filteredVariants.reduce(
                  (sum, v) => sum + getTotalStock(v),
                  0
                ),
                defaultValue: `Total: ${filteredVariants.reduce(
                  (sum, v) => sum + getTotalStock(v),
                  0
                )} units`,
              })}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
