"use client";

import { Search, ChevronDown, X, Filter } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useEffect, useTransition, useOptimistic } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { ListLayoutToggle } from "@/features/global/components/list-layout-toggle/list-layout-toggle";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
import { getProductSortOptions, PRODUCT_STATUS_MESSAGES } from "@/features/products/constants";
import type {
  ProductFiltersProps,
  ProductSortSelectProps,
} from "@/features/products/types/components";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Sort select dropdown component
 */
function ProductSortSelect({
  value,
  onChange,
  className = "",
}: ProductSortSelectProps) {
  const t = useTranslations();
  const tSort = useTranslations('products.sortOptions');
  const sortOptions = getProductSortOptions(tSort);

  const currentOption = sortOptions.find((option) => option.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn("justify-between w-full md:w-48", className)}
        >
          <span className="truncate">
            {currentOption?.label || t("products.filters.sortLabel")}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {sortOptions.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={
              value === option.value ? "bg-accent text-accent-foreground" : ""
            }
          >
            <div>
              <div className="font-medium">{option.label}</div>
              {option.description && (
                <div className="text-xs text-muted-foreground">
                  {option.description}
                </div>
              )}
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Status select dropdown component
 */
function ProductStatusSelect({
  value,
  onChange,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const t = useTranslations();
  const statusOptions = [
    { value: "", label: t("products.filters.statusAll") },
    { value: "ACTIVE", label: t(PRODUCT_STATUS_MESSAGES.ACTIVE) },
    { value: "DRAFT", label: t(PRODUCT_STATUS_MESSAGES.DRAFT) },
    { value: "ARCHIVED", label: t(PRODUCT_STATUS_MESSAGES.ARCHIVED) },
  ];

  const currentOption =
    statusOptions.find((option) => option.value === value) || statusOptions[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn("justify-between w-full md:w-44", className)}
        >
          <span className="truncate">{currentOption.label}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {statusOptions.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={
              value === option.value ? "bg-accent text-accent-foreground" : ""
            }
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Product filters component with search, status, and sort
 */
export function ProductFilters({
  search,
  sort,
  status,
  layout,
  onSearchChange,
  onSortChange,
  onStatusChange,
  onLayoutChange,
  onClearFilters,
  isPending: parentIsPending,
  className = "",
}: ProductFiltersProps) {
  const t = useTranslations();
  const [localSearch, setLocalSearch] = useState(search);
  const [isPending, startTransition] = useTransition();
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Optimistic states for immediate feedback
  const [optimisticSort, setOptimisticSort] = useOptimistic(sort);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(status);

  // Sync local search with prop when it changes externally
  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  // Handle search with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== search) {
        startTransition(() => {
          onSearchChange(localSearch);
        });
      }
    }, DEBOUNCE_SEARCH);

    return () => clearTimeout(timer);
  }, [localSearch, search, onSearchChange]);

  const handleSortChange = (newSort: string) => {
    startTransition(() => {
      setOptimisticSort(newSort);
      onSortChange(newSort);
    });
  };

  const handleStatusChange = (newStatus: string) => {
    startTransition(() => {
      setOptimisticStatus(newStatus);
      onStatusChange(newStatus);
    });
  };

  const activeFiltersCount = [
    search !== "",
    status !== "",
    sort !== "createdAt-desc",
  ].filter(Boolean).length;

  const hasActiveFilters = activeFiltersCount > 0;

  const handleClearFilters = () => {
    onClearFilters();
    setIsMobileFiltersOpen(false);
  };

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left side: Search, Active Filters, and Results Status */}
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          {/* Mobile: Search + Filters Drawer button (same row) */}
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
                startIcon={(
                  <Search
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-colors",
                      (isPending || parentIsPending) && "text-primary animate-pulse",
                    )}
                  />
                )}
                endIcon={localSearch ? (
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
                ) : undefined}
              />
            </div>

            <ListLayoutToggle
              layout={layout}
              onLayoutChange={onLayoutChange}
              switchToGridLabel={t("products.filters.switchToGrid")}
              switchToRowLabel={t("products.filters.switchToRow")}
            />

            <div className="md:hidden">
              <Drawer open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                <DrawerTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="relative h-9 gap-2 px-3"
                    aria-label={t("products.filters.filterButtonAria")}
                  >
                    <Filter className="h-4 w-4" />
                    <span className="text-xs font-medium">{t("products.filters.filterButton")}</span>
                    {hasActiveFilters ? (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {activeFiltersCount}
                      </span>
                    ) : null}
                  </Button>
                </DrawerTrigger>

                <DrawerContent className="pb-4">
                  <DrawerHeader>
                    <div className="flex items-center justify-between gap-3">
                      <DrawerTitle>{t("products.filters.filterTitle")}</DrawerTitle>
                      <DrawerClose asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={t("products.filters.filterCloseAria")}>
                          <X className="h-4 w-4" />
                        </Button>
                      </DrawerClose>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {hasActiveFilters
                        ? (activeFiltersCount === 1 ? t("products.filters.activeFilter", { count: activeFiltersCount }) : t("products.filters.activeFilters", { count: activeFiltersCount }))
                        : t("products.filters.filterNone")}
                    </div>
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
                      disabled={!hasActiveFilters || isPending || parentIsPending}
                    >
                      {t("products.filters.filterClear")}
                    </Button>
                    <DrawerClose asChild>
                      <Button disabled={isPending || parentIsPending}>{t("products.filters.filterApply")}</Button>
                    </DrawerClose>
                  </DrawerFooter>
                </DrawerContent>
              </Drawer>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {/* Active filters badge with integrated clear button */}
            {hasActiveFilters && (
              <Badge
                variant="secondary"
                className="flex gap-1.5 px-2.5 py-1 font-medium bg-primary/10 text-primary border-primary/20 animate-in fade-in zoom-in-95 duration-300 h-8"
              >
                <Filter className="h-3 w-3" />
                <span className="hidden sm:inline whitespace-nowrap">
                  {activeFiltersCount === 1
                    ? t("products.filters.activeFilter", { count: activeFiltersCount })
                    : t("products.filters.activeFilters", { count: activeFiltersCount })}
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

            {/* Status Indicator - Show "Filtrado" when filters active, "Total" when no filters, loading indicator when pending */}
            <div className="flex items-center gap-2 px-1">
              {hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                  <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                    {t("products.filters.filtered")}
                  </span>
                </div>
              )}

              {!hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                  <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">
                    {t("products.filters.total")}
                  </span>
                </div>
              )}

              {(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                  <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                  <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                    {t("products.filters.loading")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right side: Filters and Sorting */}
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
        </div>
      </div>
    </div>
  );
}
