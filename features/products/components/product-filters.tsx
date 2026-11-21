"use client";

import { useTranslations } from "next-intl";
import {
  parseAsInteger,
  parseAsString,
  useQueryStates,
} from "nuqs";
import { useState, useEffect, useTransition, useOptimistic } from "react";

import { ActiveFiltersBadge } from "@/features/global/components/active-filters-badge/active-filters-badge";
import { FiltersDialog, FiltersDialogField } from "@/features/global/components/filters-dialog/filters-dialog";
import { OptionSelect } from "@/features/global/components/option-select/option-select";
import { SearchField } from "@/features/global/components/search-field/search-field";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
import { AddProductButtonGate } from "@/features/products/components/add-product-button-gate";
import { PRODUCT_DEFAULT_SORT, PRODUCT_STATUS_MESSAGES, getProductSortOptions } from "@/features/products/constants";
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
  const tSort = useTranslations("products.sortOptions");
  const [isPending, startTransition] = useTransition();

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


  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticSort, setOptimisticSort] = useOptimistic(params.sort);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(params.status);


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
  };


  const activeFiltersCount = [
    params.search !== "",
    params.status !== "",
    params.sort !== PRODUCT_DEFAULT_SORT,
  ].filter(Boolean).length;

  const statusOptions = [
    { value: "", label: t("products.filters.statusAll") },
    { value: "ACTIVE", label: t(PRODUCT_STATUS_MESSAGES.ACTIVE) },
    { value: "DRAFT", label: t(PRODUCT_STATUS_MESSAGES.DRAFT) },
    { value: "ARCHIVED", label: t(PRODUCT_STATUS_MESSAGES.ARCHIVED) },
  ];

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          <div className="flex w-full items-center gap-2">
            <div className="flex-1 md:flex-none md:w-55">
              <SearchField
                label={t("products.filters.searchLabel")}
                placeholder={t("products.filters.searchPlaceholder")}
                value={localSearch}
                onValueChange={setLocalSearch}
                clearLabel={t("products.filters.searchClearAria")}
                isPending={isPending}
              />
            </div>


            <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending}>
              <FiltersDialogField label={t("products.filters.statusLabel")}>
                <OptionSelect value={optimisticStatus} onChange={handleStatusChange} options={statusOptions} />
              </FiltersDialogField>
              <FiltersDialogField label={t("products.filters.sortLabel")}>
                <OptionSelect
                  value={optimisticSort}
                  onChange={handleSortChange}
                  options={getProductSortOptions(tSort)}
                  menuClassName="w-56"
                />
              </FiltersDialogField>
            </FiltersDialog>
          </div>

          <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />
        </div>

        {storeId && accountType !== undefined && currentProductCount !== undefined && (
          <div className="flex items-center gap-2">
            <AddProductButtonGate
              storeId={storeId}
              accountType={accountType}
              currentProductCount={currentProductCount}
              canCreate={canCreate}
              hideTextOnMobile
            />
          </div>
        )}
      </div>
    </div>
  );
}
