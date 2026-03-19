"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Trash2, Archive, CheckCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/* import { AccessGate, useAccessManager } from "@/features/access/components"; */
import { Button } from "@/features/global/components/button/button";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { bulkUpdateProductsAction } from "@/features/products/actions";
/* import { CreateProductForm } from "@/features/products/components/create-form"; */
import { ProductCardRow } from "@/features/products/components/product-card-row";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductPagination } from "@/features/products/components/product-pagination";
import { PRODUCT_DEFAULT_PAGE_SIZE, PRODUCT_DEFAULT_SORT, PRODUCT_UI_MESSAGES } from "@/features/products/constants";
import type {
  BulkProductOperation,
  ProductListContainerProps,
} from "@/features/products/types";
import { cn } from "@/features/shadcn/utils/cn";
/* import { DEFAULT_ACCOUNT_TYPE, getProductsPerStoreLimit, hasReachedProductsPerStoreLimit } from "@/features/subscriptions/config";

import type { AccountType } from "@prisma/client"; */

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

/**
 * ProductListContainer Component
 *
 * Client component that displays products using BaseCard in row layout.
 * Uses nuqs for URL state management to sync search params with URL.
 */
export function ProductListContainer({
  products,
  total: _total,
  /* totalAll, */
  storeId,
  subdomain,
}: ProductListContainerProps) {
  const t = useTranslations();
  /* const { user } = useAccessManager();

  const accountType = (user?.roles?.[0] ?? DEFAULT_ACCOUNT_TYPE) as AccountType;
  const productsLimit = getProductsPerStoreLimit(accountType);
  const isProductLimitReached = hasReachedProductsPerStoreLimit(accountType, totalAll);
  const productLimitTooltip = isProductLimitReached
    ? productsLimit === Infinity
      ? t("products.list.limitTooltipUnlimited")
      : t("products.list.limitTooltip", { limit: productsLimit })
    : undefined; */
  // Bulk selection state
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(
    new Set(),
  );
  const [isPending, startTransition] = useTransition();

  // nuqs search params state management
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

  // Handlers for filter/search changes
  const handleSearchChange = (search: string) => {
    startTransition(() => {
      setSearchParams({ search, page: 1 });
    });
  };

  const handleStatusChange = (status: string) => {
    startTransition(() => {
      setSearchParams({ status, page: 1 });
    });
  };

  const handleSortChange = (sort: string) => {
    startTransition(() => {
      setSearchParams({ sort });
    });
  };

  const handleClearFilters = () => {
    startTransition(() => {
      setSearchParams({
        search: "",
        status: "",
        sort: PRODUCT_DEFAULT_SORT,
        page: 1,
      });
    });
  };

  // Toggle individual product selection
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

  // Toggle select all on current page
  const handleToggleSelectAll = () => {
    if (selectedProducts.size === products.length && products.length > 0) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(products.map((p) => p.id)));
    }
  };

  // Handle bulk actions
  const handleBulkAction = async (type: "archive" | "delete" | "activate") => {
    if (selectedProducts.size === 0) return;

    startTransition(async () => {
      try {
        const productIds = Array.from(selectedProducts);
        const result = await bulkUpdateProductsAction(productIds, storeId, {
          type,
        } as BulkProductOperation);

        if (result.hasError) {
          toast.error(
            translateMessageKey(
              result.message,
              t,
              t("products.list.bulkError"),
              result.messageValues
            )
          );
        } else {
          toast.success(
            translateMessageKey(
              result.message,
              t,
              t("products.list.bulkSuccess"),
              result.messageValues
            )
          );
          setSelectedProducts(new Set());
        }
      } catch (error) {
        toast.error(t("products.list.unexpectedError"));
        console.error(error);
      }
    });
  };

  const totalPages = Math.ceil(_total / searchParams.pageSize);

  const hasActiveFilters =
    [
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

  return (
    <div className="flex w-full flex-col gap-6 grow">
      <div className="flex flex-1 flex-col gap-4">
        {/* <div className="flex items-center justify-end">
          <AccessGate
            when={!isProductLimitReached}
            mode="disable"
            tooltip={productLimitTooltip}
            className="w-fit"
          >
            <CreateProductForm
              storeId={_storeId}
              trigger={<Button>{t("products.list.createButton")}</Button>}
            />
          </AccessGate>
        </div> */}

        {/* Search and Filters UI */}
        <ProductFilters
          search={searchParams.search}
          sort={searchParams.sort}
          status={searchParams.status}
          onSearchChange={handleSearchChange}
          onSortChange={handleSortChange}
          onStatusChange={handleStatusChange}
          onClearFilters={handleClearFilters}
          isPending={isPending}
        />

        <div
          className={cn(
            "flex w-full flex-col gap-1.5 transition-opacity duration-200",
            isPending && "opacity-60 pointer-events-none",
          )}
        >
          {/* Empty state */}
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
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                  className="mt-6"
                >
                  {t("products.list.clearFilters")}
                </Button>
              )}
            </div>
          ) : (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col gap-2"
            >
              {/* Header row with column labels */}
              <div className="hidden md:flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
                <div className="flex w-10 shrink-0 items-center justify-center -ml-2">
                  <input
                    type="checkbox"
                    checked={
                      selectedProducts.size === products.length &&
                      products.length > 0
                    }
                    ref={(el) => {
                      if (el) {
                        el.indeterminate =
                          selectedProducts.size > 0 &&
                          selectedProducts.size < products.length;
                      }
                    }}
                    onChange={handleToggleSelectAll}
                    className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-2 focus:ring-primary/20 focus:ring-offset-0 transition-all cursor-pointer"
                  />
                </div>
                <div className="flex h-8 items-center pl-10">{t("products.list.columnProduct")}</div>
                <div className="flex flex-1 items-center justify-center">
                  {t("products.list.columnSku")}
                </div>
                <div className="flex flex-1 items-center justify-center">
                  {t("products.list.columnStatus")}
                </div>
                <div className="flex flex-1 items-center justify-center">
                  {t("products.list.columnPrice")}
                </div>
                <div className="flex flex-1 items-center justify-center">
                  {t("products.list.columnStock")}
                </div>
                <div className="flex w-[100px] items-center justify-end pr-2 text-right">
                  {t("products.list.columnActions")}
                </div>
              </div>
              <AnimatePresence mode="popLayout" initial={false}>
                {products.map((product) => (
                  <motion.div
                    key={product.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                  >
                    <ProductCardRow
                      product={product}
                      isSelected={selectedProducts.has(product.id)}
                      onToggleSelect={handleToggleSelect}
                      subdomain={subdomain}
                      storeId={storeId}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      {/* Bulk actions toolbar - shown when items are selected */}
      {selectedProducts.size > 0 && (
        <div className="fixed bottom-8 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-2xl border border-primary/20 bg-card/95 backdrop-blur-md px-6 py-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.3)] animate-in fade-in slide-in-from-bottom-8 duration-500 ring-1 ring-white/10">
          <div className="flex items-center gap-3 border-r pr-5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-[11px] font-heavy text-primary-foreground shadow-lg shadow-primary/20">
              {selectedProducts.size}
            </div>
            <span className="text-sm font-semibold tracking-tight">
              {t("products.list.bulkSelected")}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleBulkAction("activate")}
              disabled={isPending}
              className="h-9 gap-2 px-3 text-xs font-semibold hover:bg-emerald-500/10 hover:text-emerald-500 rounded-xl transition-all"
            >
              <CheckCircle className="h-4 w-4" />
              <span className="hidden sm:inline">{t("products.list.bulkActivate")}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleBulkAction("archive")}
              disabled={isPending}
              className="h-9 gap-2 px-3 text-xs font-semibold hover:bg-amber-500/10 hover:text-amber-500 rounded-xl transition-all"
            >
              <Archive className="h-4 w-4" />
              <span className="hidden sm:inline">{t("products.list.bulkArchive")}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm(t("products.list.bulkDeleteConfirm"))) {
                  handleBulkAction("delete");
                }
              }}
              disabled={isPending}
              className="h-9 gap-2 px-3 text-xs font-semibold hover:bg-destructive/10 hover:text-destructive rounded-xl transition-all"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">{t("products.list.bulkDelete")}</span>
            </Button>
          </div>

          <div className="border-l pl-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedProducts(new Set())}
              className="h-8 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg px-2.5 transition-colors"
            >
              {t("products.list.bulkCancel")}
            </Button>
          </div>
        </div>
      )}

      {/* Pagination Controls - anchored at the bottom */}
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
