"use client";

import { Search, X, Filter } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  parseAsInteger,
  parseAsString,
  useQueryState,
  useQueryStates,
} from "nuqs";
import { useState, useEffect, useTransition, useOptimistic } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/features/global/components/dialog/dialog";
import { InputField } from "@/features/global/components/form";
import { ListLayoutToggle } from "@/features/global/components/list-layout-toggle/list-layout-toggle";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
import type { ListLayout } from "@/features/global/types/list-layout.types";
import { AddProductButtonGate } from "@/features/products/components/add-product-button-gate";
import { ProductSortSelect } from "@/features/products/components/product-sort-select";
import { ProductStatusSelect } from "@/features/products/components/product-status-select";
import { PRODUCT_DEFAULT_SORT } from "@/features/products/constants";
import { cn } from "@/features/shadcn/utils/cn";

import type { AccountType } from "@prisma/client";

interface ProductFiltersProps {
  className?: string;
  storeId?: string;
  accountType?: AccountType;
  currentProductCount?: number;
  canCreate?: boolean;
}

export function ProductFilters({ className = "", storeId, accountType, currentProductCount, canCreate = true }: ProductFiltersProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Filter params — shallow: false triggers server re-fetch
  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(""),
      status: parseAsString.withDefault(""),
      sort: parseAsString.withDefault(PRODUCT_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  );

  // Layout — shallow: true (no server navigation, pure UI preference)
  const [layout, setLayoutParam] = useQueryState(
    "layout",
    parseAsString.withDefault("row"),
  );

  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticSort, setOptimisticSort] = useOptimistic(params.sort);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(params.status);

  // Default to grid on mobile on first mount
  useEffect(() => {
    if (window.innerWidth < 768) {
      void setLayoutParam("grid");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync local search with URL (browser back/forward)
  useEffect(() => {
    setLocalSearch(params.search);
  }, [params.search]);

  // Debounced search write
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== params.search) {
        startTransition(() => {
          void setParams({ search: localSearch, page: 1 });
        });
      }
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch]);

  const handleSortChange = (newSort: string) => {
    startTransition(() => {
      setOptimisticSort(newSort);
      void setParams({ sort: newSort });
    });
  };

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      setOptimisticStatus(newStatus);
      void setParams({ status: newStatus, page: 1 });
    });
  };

  const handleClearFilters = () => {
    startTransition(() => {
      void setParams({
        search: "",
        status: "",
        sort: PRODUCT_DEFAULT_SORT,
        page: 1,
      });
    });
    setLocalSearch("");
    setIsMobileFiltersOpen(false);
  };

  const handleLayoutChange = (newLayout: ListLayout) => {
    void setLayoutParam(newLayout);
  };

  const activeFiltersCount = [
    params.search !== "",
    params.status !== "",
    params.sort !== "createdAt-desc",
  ].filter(Boolean).length;

  const hasActiveFilters = activeFiltersCount > 0;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 md:flex-none md:w-55">
              <InputField
                label={t("products.filters.searchLabel")}
                ariaLabel={t("products.filters.searchLabel")}
                hideLabel
                placeholder={t("products.filters.searchPlaceholder")}
                value={localSearch}
                inputMode="search"
                onChange={(e) => setLocalSearch(e.currentTarget.value)}
                className="bg-card! backdrop-blur-xs rounded-[4px]"
                inputClassName="text-xs md:text-xs"
                startIcon={
                  <Search
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-colors",
                      isPending && "text-primary animate-pulse",
                    )}
                  />
                }
                endIcon={
                  localSearch ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon-sm"
                      onClick={() => setLocalSearch("")}
                      className="h-8 w-8 p-0 hover:bg-transparent rounded-[4px]"
                      aria-label={t("products.filters.searchClearAria")}
                      tooltip="Clean search"
                    >
                      <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                    </Button>
                  ) : undefined
                }
              />
            </div>

            <ListLayoutToggle
              layout={layout as ListLayout}
              onLayoutChange={handleLayoutChange}
              switchToGridLabel={t("products.filters.switchToGrid")}
              switchToRowLabel={t("products.filters.switchToRow")}
            />

            <Dialog
              responsive="drawer-mobile"
              open={isMobileFiltersOpen}
              onOpenChange={setIsMobileFiltersOpen}
            >
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="relative h-9 gap-2 px-3 rounded-[4px]"
                  aria-label={t("products.filters.filterButtonAria")}
                >
                  <Filter className="h-4 w-4" />
                  <span className="text-xs font-medium max-md:hidden">
                    {t("products.filters.filterButton")}
                  </span>
                  {hasActiveFilters ? (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                      {activeFiltersCount}
                    </span>
                  ) : null}
                </Button>
              </DialogTrigger>

              <DialogContent size="sm" className="pb-4">
                <DialogHeader className="p-0">
                  <DialogTitle className="flex flex-col px-4 py-2 text-sm font-medium text-muted-foreground md:px-0 md:py-0">
                    <span className="font-semibold text-foreground">
                      {t("products.filters.filterTitle")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? activeFiltersCount === 1
                          ? t("products.filters.activeFilter", {
                              count: activeFiltersCount,
                            })
                          : t("products.filters.activeFilters", {
                              count: activeFiltersCount,
                            })
                        : t("products.filters.filterNone")}
                    </span>
                  </DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-3 px-4 md:px-0">
                  <div className="flex flex-col gap-1.5">
                    <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                      {t("products.filters.statusLabel")}
                    </Typography>
                    <ProductStatusSelect
                      value={optimisticStatus}
                      onChange={handleStatusChange}
                      className="h-9 text-[11px] w-full rounded-[4px]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Typography as="div" variant="eyebrow-sm" weight="bold" className="tracking-widest text-muted-foreground/80">
                      {t("products.filters.sortLabel")}
                    </Typography>
                    <ProductSortSelect
                      value={optimisticSort}
                      onChange={handleSortChange}
                      className="h-9 text-[11px] w-full rounded-[4px]"
                    />
                  </div>
                </div>

                <DialogFooter className="px-4 md:px-0">
                  <Button
                    variant="outline"
                    className="rounded-[4px]"
                    onClick={handleClearFilters}
                    disabled={!hasActiveFilters || isPending}
                  >
                    {t("products.filters.filterClear")}
                  </Button>
                  <DialogClose asChild>
                    <Button className="rounded-[4px]" disabled={isPending}>
                      {t("products.filters.filterApply")}
                    </Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {hasActiveFilters && (
              <Badge
                variant="secondary"
                className="flex gap-1.5 px-2.5 py-1 font-medium bg-primary/10 text-primary border-primary/20 animate-in fade-in zoom-in-95 duration-300 h-8"
              >
                <Filter className="h-3 w-3" />
                <span className="hidden sm:inline whitespace-nowrap">
                  {activeFiltersCount === 1
                    ? t("products.filters.activeFilter", {
                        count: activeFiltersCount,
                      })
                    : t("products.filters.activeFilters", {
                        count: activeFiltersCount,
                      })}
                </span>
                <span className="sm:hidden">{activeFiltersCount}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  className="h-auto px-1 py-0.5 ml-1 hover:bg-primary/20 rounded text-xs"
                  aria-label={t("products.filters.filterClear")}
                >
                  <X className="h-3 w-3 mr-1" />
                  {t("products.filters.filterClearShort")}
                </Button>
              </Badge>
            )}

            {(hasActiveFilters || isPending) && (
              <div className="flex items-center gap-2 px-1">
                {hasActiveFilters && !isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                    <Typography as="span" variant="eyebrow-sm" weight="bold" className="text-primary">
                      {t("products.filters.filtered")}
                    </Typography>
                  </div>
                )}

                {isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                    <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                    <Typography as="span" variant="eyebrow-sm" weight="bold" className="text-primary">
                      {t("products.filters.loading")}
                    </Typography>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {storeId && accountType !== undefined && currentProductCount !== undefined && (
          <div className="flex items-center gap-2">
            <AddProductButtonGate
              storeId={storeId}
              accountType={accountType}
              currentProductCount={currentProductCount}
              canCreate={canCreate}
              className="h-9 rounded-[4px]"
              hideTextOnMobile
            />
          </div>
        )}
      </div>
    </div>
  );
}
