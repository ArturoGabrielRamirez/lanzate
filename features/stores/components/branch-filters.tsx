"use client";

import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useOptimistic, useState, useTransition } from "react";

import { ActiveFiltersBadge } from "@/features/global/components/active-filters-badge/active-filters-badge";
import { FiltersDialog, FiltersDialogField } from "@/features/global/components/filters-dialog/filters-dialog";
import { ListToolbar } from "@/features/global/components/list-toolbar/list-toolbar";
import { OptionSelect } from "@/features/global/components/option-select/option-select";
import { SearchField } from "@/features/global/components/search-field/search-field";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
import { AddBranchButtonGate } from "@/features/stores/components/add-branch-button-gate";
import { BRANCH_DEFAULT_SORT, getBranchSortOptions } from "@/features/stores/constants";

import type { AccountType } from "@prisma/client";

export function BranchFilters({ storeId, accountType, currentBranchCount }: { storeId?: string; accountType?: AccountType; currentBranchCount?: number }) {
    const t = useTranslations("store.branchFilters");
    const tSort = useTranslations("store.branchSort");
    const sortOptions = getBranchSortOptions(tSort);

    const [isPending, startTransition] = useTransition();

    // Filter params — shallow: false triggers server re-fetch
    const [params, setParams] = useQueryStates(
        {
            search: parseAsString.withDefault(""),
            sort: parseAsString.withDefault(BRANCH_DEFAULT_SORT),
            page: parseAsInteger.withDefault(1),
        },
        { shallow: false },
    );


    const [localSearch, setLocalSearch] = useState(params.search);
    const [optimisticSort, setOptimisticSort] = useOptimistic(params.sort);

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
            void setParams({ sort: newSort, page: 1 });
        });
    };

    const handleClearFilters = () => {
        startTransition(() => {
            void setParams({ search: "", sort: BRANCH_DEFAULT_SORT, page: 1 });
        });
        setLocalSearch("");
    };

    const activeFiltersCount = [
        params.search !== "",
        params.sort !== BRANCH_DEFAULT_SORT,
    ].filter(Boolean).length;

    return (
        <ListToolbar
            search={
                <div className="flex-1 md:flex-none md:w-55">
                    <SearchField
                        label={t("searchLabel")}
                        placeholder={t("searchPlaceholder")}
                        value={localSearch}
                        onValueChange={setLocalSearch}
                        clearLabel={t("clearSearch")}
                        isPending={isPending}
                    />
                </div>
            }
            filters={
                <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending}>
                    <FiltersDialogField label={t("sortSection")}>
                        <OptionSelect value={optimisticSort} onChange={handleSortChange} options={sortOptions} />
                    </FiltersDialogField>
                </FiltersDialog>
            }
            activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />}
            primaryAction={
                storeId && accountType !== undefined && currentBranchCount !== undefined ? (
                    <AddBranchButtonGate
                        storeId={storeId}
                        accountType={accountType}
                        currentBranchCount={currentBranchCount}
                    />
                ) : undefined
            }
        />
    );
}
