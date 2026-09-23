"use client";

import { ChevronDown, Filter, LayoutGrid, LayoutList, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from "nuqs";
import { useEffect, useOptimistic, useState, useTransition } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { DEBOUNCE_SEARCH } from "@/features/global/constants";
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
import { CreateBranchFormDialog } from "@/features/stores/components/create-branch-form/create-branch-form-dialog";
import { CreateBranchProvider } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { BRANCH_DEFAULT_SORT, getBranchSortOptions } from "@/features/stores/constants";

export function BranchFilters({ className = "", storeId }: { className?: string; storeId?: string }) {
    const t = useTranslations("store.branchFilters");
    const tSort = useTranslations("store.branchSort");
    const sortOptions = getBranchSortOptions(tSort);

    const [isPending, startTransition] = useTransition();
    const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

    // Filter params — shallow: false triggers server re-fetch
    const [params, setParams] = useQueryStates(
        {
            search: parseAsString.withDefault(""),
            sort: parseAsString.withDefault(BRANCH_DEFAULT_SORT),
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
            void setParams({ sort: newSort, page: 1 });
        });
    };

    const handleClearFilters = () => {
        startTransition(() => {
            void setParams({ search: "", sort: BRANCH_DEFAULT_SORT, page: 1 });
        });
        setLocalSearch("");
        setIsMobileFiltersOpen(false);
    };

    const activeFiltersCount = [
        params.search !== "",
        params.sort !== BRANCH_DEFAULT_SORT,
    ].filter(Boolean).length;

    const hasActiveFilters = activeFiltersCount > 0;
    const currentSortOption = sortOptions.find((o) => o.value === optimisticSort);

    return (
        <div className={cn("flex flex-col gap-4", className)}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                {/* Left: search + filter status */}
                <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
                    <div className="flex w-full items-center gap-2">
                        <div className="flex-1 md:flex-none md:w-55">
                            <InputField
                                label={t("searchLabel")}
                                ariaLabel={t("searchLabel")}
                                hideLabel
                                placeholder={t("searchPlaceholder")}
                                value={localSearch}
                                inputMode="search"
                                onChange={(e) => setLocalSearch(e.currentTarget.value)}
                                className="bg-card! backdrop-blur-xs"
                                inputClassName="text-xs md:text-xs"
                                startIcon={(
                                    <Search
                                        className={cn(
                                            "h-4 w-4 text-muted-foreground transition-colors",
                                            isPending && "text-primary animate-pulse",
                                        )}
                                    />
                                )}
                                endIcon={localSearch ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        onClick={() => setLocalSearch("")}
                                        className="h-8 w-8 p-0 hover:bg-transparent"
                                        aria-label={t("clearSearch")}
                                    >
                                        <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                                    </Button>
                                ) : undefined}
                            />
                        </div>

                        <Button
                            variant="outline"
                            size="sm"
                            className="h-9 w-9 shrink-0 p-0"
                            aria-label={layout === "row" ? t("switchToGrid") : t("switchToRow")}
                            onClick={() => void setLayoutParam(layout === "row" ? "grid" : "row")}
                        >
                            {layout === "row" ? (
                                <LayoutList className="h-4 w-4" />
                            ) : (
                                <LayoutGrid className="h-4 w-4" />
                            )}
                        </Button>

                        {storeId && (
                            <CreateBranchProvider>
                                <CreateBranchFormDialog
                                    storeId={storeId}
                                    trigger={
                                        <Button variant="default" size="sm" className="h-9 gap-1.5 px-3 md:hidden">
                                            <Plus className="h-4 w-4" />
                                            <span className="text-xs font-medium">{t("addBranch")}</span>
                                        </Button>
                                    }
                                />
                            </CreateBranchProvider>
                        )}

                        <div className="md:hidden">
                            <Drawer open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                                <DrawerTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="relative h-9 gap-2 px-3"
                                        aria-label={t("openFilters")}
                                    >
                                        <Filter className="h-4 w-4" />
                                        <span className="text-xs font-medium">{t("filter")}</span>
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
                                                {t("filtersTitle")}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {hasActiveFilters
                                                    ? t("activeFilterCount", { count: activeFiltersCount })
                                                    : t("noFilters")}
                                            </span>
                                        </DrawerTitle>
                                    </DrawerHeader>

                                    <div className="flex flex-col gap-3 px-4">
                                        <div className="flex flex-col gap-1.5">
                                            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                                                {t("sortSection")}
                                            </div>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="outline" className="h-9 text-[11px] w-full justify-between">
                                                        <span className="truncate">{currentSortOption?.label ?? t("sortBy")}</span>
                                                        <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-44">
                                                    {sortOptions.map((option) => (
                                                        <DropdownMenuItem
                                                            key={option.value}
                                                            onClick={() => handleSortChange(option.value)}
                                                            className={optimisticSort === option.value ? "bg-accent text-accent-foreground" : ""}
                                                        >
                                                            {option.label}
                                                        </DropdownMenuItem>
                                                    ))}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </div>

                                    <DrawerFooter className="px-4">
                                        <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters || isPending}>
                                            {t("clearFilters")}
                                        </Button>
                                        <DrawerClose asChild>
                                            <Button disabled={isPending}>{t("done")}</Button>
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
                                <span className="hidden sm:inline">{t("activeFilterCount", { count: activeFiltersCount })}</span>
                                <span className="sm:hidden">{activeFiltersCount}</span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearFilters}
                                    className="h-auto px-1 py-0.5 ml-1 hover:bg-primary/20 rounded text-xs"
                                    aria-label={t("clearFilters")}
                                >
                                    <X className="h-3 w-3 mr-1" />
                                    {t("clear")}
                                </Button>
                            </Badge>
                        )}

                        <div className="flex items-center gap-2 px-1">
                            {hasActiveFilters && !isPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">{t("badgeFiltered")}</span>
                                </div>
                            )}
                            {!hasActiveFilters && !isPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                                    <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">{t("badgeTotal")}</span>
                                </div>
                            )}
                            {isPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                                    <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">{t("badgeLoading")}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: sort */}
                <div className="hidden md:flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="h-9 text-[11px] w-37.5 justify-between">
                                <span className="truncate">{currentSortOption?.label ?? t("sortBy")}</span>
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                            {sortOptions.map((option) => (
                                <DropdownMenuItem
                                    key={option.value}
                                    onClick={() => handleSortChange(option.value)}
                                    className={optimisticSort === option.value ? "bg-accent text-accent-foreground" : ""}
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {storeId && (
                        <CreateBranchProvider>
                            <CreateBranchFormDialog
                                storeId={storeId}
                                trigger={
                                    <Button variant="default" size="sm" className="h-9 gap-1.5 px-3">
                                        <Plus className="h-4 w-4" />
                                        <span className="text-xs font-medium">{t("addBranch")}</span>
                                    </Button>
                                }
                            />
                        </CreateBranchProvider>
                    )}
                </div>
            </div>
        </div>
    );
}
