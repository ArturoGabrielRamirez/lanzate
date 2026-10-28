"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Package } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from "nuqs";
import React, { useState, useTransition } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { Button } from "@/features/global/components/button/button";
import { IndustrialTableShell } from "@/features/global/components/industrial-table";
import { Item } from "@/features/global/components/item/item";
import {
  itemDescriptionVariants,
  itemIconContainerVariants,
  itemLabelVariants,
} from "@/features/global/components/item/item-variants";
import { useListKeyboardNav } from "@/features/global/hooks/use-list-keyboard-nav";
import { modalDepth } from "@/features/global/stores/modal-depth";
import { isTypingInInput } from "@/features/global/utils/is-typing-in-input";
import { CreateProductForm } from "@/features/products/components/create-form";
import { ProductCardDefault } from "@/features/products/components/product-card-default";
import { ProductCardRow } from "@/features/products/components/product-card-row";
import { ProductListColumnHeader } from "@/features/products/components/product-list-column-header";
import { ProductPagination } from "@/features/products/components/product-pagination";
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_DEFAULT_SORT, PRODUCT_UI_MESSAGES } from "@/features/products/constants";
import type { ProductListContainerProps } from "@/features/products/types";
import { cn } from "@/features/shadcn/utils/cn";


const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.2, ease: "easeIn" },
  },
};

export function ProductListContainer({
  products,
  total: _total,
  storeId,
  subdomain,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  canDuplicate = true,
  canManageStock = true,
}: ProductListContainerProps) {
  const t = useTranslations();
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: products });

  const [searchParams, setSearchParams] = useQueryStates(
    {
      search: parseAsString.withDefault(""),
      status: parseAsString.withDefault(""),
      sort: parseAsString.withDefault(PRODUCT_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(PRODUCT_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Layout is written by ProductFilters (shallow), we only read here
  const [layout] = useQueryState("layout", parseAsString.withDefault("row"));

  const handleToggleSelect = (productId: string) => {
    setSelectedProducts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  const totalPages = Math.ceil(_total / searchParams.pageSize);

  const hasActiveFilters = [
    searchParams.search !== "",
    searchParams.status !== "",
    searchParams.sort !== "createdAt-desc",
  ].filter(Boolean).length > 0;

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => {
      setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
    });
  };

  const handleClearFilters = () => {
    startTransition(() => {
      setSearchParams({ search: "", status: "", sort: PRODUCT_DEFAULT_SORT, page: 1 });
    });
  };

  // In-row edit/delete shortcuts — use data attribute to avoid motion.div ref forwarding issues
  useHotkeys('e', (ev) => {
    if (isTypingInInput() || modalDepth.get() > 0) return;
    const row = document.querySelector('[data-kb-selected="true"]') as HTMLElement | null;
    if (!row) return;
    ev.preventDefault();
    const btn = row.querySelector('[data-keyboard-edit]') as HTMLElement | null;
    btn?.click();
  }, { enableOnFormTags: true });

  useHotkeys('delete', (ev) => {
    if (isTypingInInput() || modalDepth.get() > 0) return;
    const row = document.querySelector('[data-kb-selected="true"]') as HTMLElement | null;
    if (!row) return;
    ev.preventDefault();
    const btn = row.querySelector('[data-keyboard-delete]') as HTMLElement | null;
    btn?.click();
  }, { enableOnFormTags: true });

  // Pagination shortcuts
  useHotkeys('comma', (ev) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    ev.preventDefault();
    handlePageChange(searchParams.page - 1);
  }, { enableOnFormTags: true });

  useHotkeys('period', (ev) => {
    if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
    ev.preventDefault();
    handlePageChange(searchParams.page + 1);
  }, { enableOnFormTags: true });

  return (
    <div className="flex w-full flex-col gap-6 grow">
      <div
        className={cn(
          "flex flex-1 flex-col gap-1.5 transition-opacity duration-200",
          isPending && "opacity-60 pointer-events-none",
        )}
      >
        {products.length === 0 ? (
          <Item
            className="flex flex-col gap-2 border-dashed md:opacity-50 md:hover:opacity-100 transition-all grow justify-center"
            variant="default"
            layout="vertical"
            size="lg"
          >
            <div className={itemIconContainerVariants({ size: "lg", iconVariant: "primary", rounded: "md" })}>
              <Package className="h-4 w-4" />
            </div>
            <div className="flex min-w-0 w-full flex-col items-center gap-3">
              <div className="flex flex-col items-center">
                <span className={itemLabelVariants({ size: "lg" })}>
                  {t(PRODUCT_UI_MESSAGES.NO_PRODUCTS)}
                </span>
                <span className={cn(itemDescriptionVariants({ size: "lg" }), "mt-0.5")}>
                  {searchParams.search || searchParams.status
                    ? t("products.list.noResultsFiltered")
                    : t(PRODUCT_UI_MESSAGES.NO_PRODUCTS_DESCRIPTION)}
                </span>
              </div>
              {hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={handleClearFilters}>
                  {t("products.list.clearFilters")}
                </Button>
              ) : canCreate ? (
                <CreateProductForm
                  storeId={storeId}
                  trigger={
                    <Button startIcon={<Package className="h-4 w-4" />}>
                      {t("store.toolbar.createProduct")}
                    </Button>
                  }
                />
              ) : null}
            </div>
          </Item>
        ) : layout === "row" ? (
          <IndustrialTableShell>
            <ProductListColumnHeader />
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col divide-y divide-border"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {products.map((product, index) => (
                  <motion.div
                    key={product.id}
                    ref={selectedIndex === index ? (selectedRowRef as React.RefObject<HTMLDivElement>) : undefined}
                    data-kb-selected={selectedIndex === index ? "true" : undefined}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                    className={cn(selectedIndex === index ? 'relative z-10 ring-2 ring-inset ring-primary' : undefined)}
                  >
                    <ProductCardRow
                      product={product}
                      isSelected={selectedProducts.has(product.id)}
                      onToggleSelect={handleToggleSelect}
                      subdomain={subdomain}
                      storeId={storeId}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      canDuplicate={canDuplicate}
                      canManageStock={canManageStock}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </IndustrialTableShell>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {products.map((product, index) => (
                <motion.div
                  key={product.id}
                  ref={selectedIndex === index ? (selectedRowRef as React.RefObject<HTMLDivElement>) : undefined}
                  data-kb-selected={selectedIndex === index ? "true" : undefined}
                  variants={itemVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  layout
                  className={cn(selectedIndex === index ? 'ring-2 ring-primary rounded-lg' : undefined)}
                >
                  <ProductCardDefault product={product} subdomain={subdomain} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
      <ProductPagination
        currentPage={searchParams.page}
        pageSize={searchParams.pageSize}
        totalItems={_total}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
