"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from "nuqs";
import React, { useState, useTransition } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { useListKeyboardNav } from "@/features/global/hooks/use-list-keyboard-nav";
import { modalDepth } from "@/features/global/stores/modal-depth";
import { isTypingInInput } from "@/features/global/utils/is-typing-in-input";
import { Button } from "@/features/global/components/button/button";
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
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-24">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8 text-muted-foreground"
              >
                <path d="M3 3h18v18H3zM21 9H3M21 15H3M12 3v18" />
              </svg>
            </div>
            <h3 className="mb-2 text-xl font-semibold tracking-tight">
              {t(PRODUCT_UI_MESSAGES.NO_PRODUCTS)}
            </h3>
            <p className="max-w-[400px] text-center text-sm text-muted-foreground leading-relaxed">
              {searchParams.search || searchParams.status
                ? t("products.list.noResultsFiltered")
                : t(PRODUCT_UI_MESSAGES.NO_PRODUCTS_DESCRIPTION)}
            </p>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={handleClearFilters} className="mt-6">
                {t("products.list.clearFilters")}
              </Button>
            )}
          </div>
        ) : (
          <>
            {layout === "row" && <ProductListColumnHeader />}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className={cn(
                layout === "row"
                  ? "flex flex-col gap-2"
                  : "grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3",
              )}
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
                    {layout === "row" ? (
                      <ProductCardRow
                        product={product}
                        isSelected={selectedProducts.has(product.id)}
                        onToggleSelect={handleToggleSelect}
                        subdomain={subdomain}
                        storeId={storeId}
                      />
                    ) : (
                      <ProductCardDefault product={product} subdomain={subdomain} />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          </>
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
