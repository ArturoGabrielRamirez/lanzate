"use client";

import { Search, X, Filter, Package } from "lucide-react";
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
import { InputField } from "@/features/global/components/form";
import { ListLayoutToggle } from "@/features/global/components/list-layout-toggle/list-layout-toggle";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
import type { ListLayout } from "@/features/global/types/list-layout.types";
import { CreateProductForm } from "@/features/products/components/create-form";
import { ProductSortSelect } from "@/features/products/components/product-sort-select";
import { ProductStatusSelect } from "@/features/products/components/product-status-select";
import { PRODUCT_DEFAULT_SORT } from "@/features/products/constants";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";
import { cn } from "@/features/shadcn/utils/cn";

interface ProductFiltersProps {
  className?: string;
  storeId?: string;
}

export function ProductFilters({ className = "", storeId }: ProductFiltersProps) {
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
                className="bg-card! backdrop-blur-xs"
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
                      className="h-8 w-8 p-0 hover:bg-transparent"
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

            <div className="md:hidden">
              <Drawer
                open={isMobileFiltersOpen}
                onOpenChange={setIsMobileFiltersOpen}
              >
                <DrawerTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative h-9 gap-2 px-3"
                    aria-label={t("products.filters.filterButtonAria")}
                  >
                    <Filter className="h-4 w-4" />
                    <span className="text-xs font-medium">
                      {t("products.filters.filterButton")}
                    </span>
                    {hasActiveFilters ? (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {activeFiltersCount}
                      </span>
                    ) : null}
                  </Button>
                </DrawerTrigger>

                <DrawerContent className="pb-4">
                  <DrawerHeader className="p-0">
                    <DrawerTitle className="flex flex-col px-4 py-2 text-sm font-medium text-muted-foreground">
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
                    </DrawerTitle>
                  </DrawerHeader>

                  <div className="flex flex-col gap-3 px-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                        {t("products.filters.statusLabel")}
                      </div>
                      <ProductStatusSelect
                        value={optimisticStatus}
                        onChange={handleStatusChange}
                        className="h-9 text-[11px] w-full"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                        {t("products.filters.sortLabel")}
                      </div>
                      <ProductSortSelect
                        value={optimisticSort}
                        onChange={handleSortChange}
                        className="h-9 text-[11px] w-full"
                      />
                    </div>
                  </div>

                  <DrawerFooter className="px-4">
                    <Button
                      variant="outline"
                      onClick={handleClearFilters}
                      disabled={!hasActiveFilters || isPending}
                    >
                      {t("products.filters.filterClear")}
                    </Button>
                    <DrawerClose asChild>
                      <Button disabled={isPending}>
                        {t("products.filters.filterApply")}
                      </Button>
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>
            </div>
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
                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                      {t("products.filters.filtered")}
                    </span>
                  </div>
                )}

                {isPending && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                    <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                      {t("products.filters.loading")}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="hidden md:flex flex-wrap items-center gap-2">
          <ProductStatusSelect
            value={optimisticStatus}
            onChange={handleStatusChange}
            className="h-9 text-[11px] w-35"
          />
          <ProductSortSelect
            value={optimisticSort}
            onChange={handleSortChange}
            className="h-9 text-[11px] w-37.5"
          />
          {storeId && (
            <CreateProductForm
              storeId={storeId}
              trigger={
                <Button size="sm" className="h-9" startIcon={<Package className="h-4 w-4" />}>
                  {t("store.toolbar.createProduct")}
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
