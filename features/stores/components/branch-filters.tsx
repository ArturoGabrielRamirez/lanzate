"use client";

import { ChevronDown, Filter, Search, X } from "lucide-react";
import { useEffect, useOptimistic, useState, useTransition } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { Input } from "@/features/shadcn/components/ui/input";
import { cn } from "@/features/shadcn/utils/cn";
import { BRANCH_SORT_OPTIONS } from "@/features/stores/constants/branch-listing.constants";
import type { BranchFiltersProps } from "@/features/stores/types/branch-listing.types";

/**
 * BranchFilters Component
 *
 * Search input (with 400ms debounce) + sort dropdown for the branch list.
 * No status filter — branches don't have a status concept.
 */
export function BranchFilters({
    search,
    sort,
    isPending,
    onSearchChange,
    onSortChange,
    onClearFilters,
    className = "",
}: BranchFiltersProps) {
    const [localSearch, setLocalSearch] = useState(search);
    const [isSortPending, startSortTransition] = useTransition();
    const [optimisticSort, setOptimisticSort] = useOptimistic(sort);

    const isAnyPending = isPending || isSortPending;

    // Sync local search when external prop changes (e.g. clear filters)
    useEffect(() => {
        setLocalSearch(search);
    }, [search]);

    // Debounced search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (localSearch !== search) {
                onSearchChange(localSearch);
            }
        }, 400);
        return () => clearTimeout(timer);
    }, [localSearch, search, onSearchChange]);

    const handleSortChange = (newSort: string) => {
        startSortTransition(() => {
            setOptimisticSort(newSort);
            onSortChange(newSort);
        });
    };

    const activeFiltersCount = [
        search !== "",
        sort !== "createdAt-desc",
    ].filter(Boolean).length;

    const hasActiveFilters = activeFiltersCount > 0;
    const currentSortOption = BRANCH_SORT_OPTIONS.find((o) => o.value === optimisticSort);

    return (
        <div className={cn("flex flex-col gap-4", className)}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                {/* Left: search + filter status */}
                <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
                    <div className="relative w-full md:max-w-[220px]">
                        <Search
                            className={cn(
                                "absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors",
                                isAnyPending && "text-primary animate-pulse",
                            )}
                        />
                        <Input
                            type="text"
                            placeholder="Buscar sucursales..."
                            value={localSearch}
                            onChange={(e) => setLocalSearch(e.target.value)}
                            className="pl-9 pr-8 h-9 text-xs focus-visible:ring-primary/20 transition-all duration-200"
                            aria-label="Buscar sucursales"
                        />
                        {localSearch && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setLocalSearch("")}
                                className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-8 p-0 hover:bg-transparent"
                                aria-label="Limpiar búsqueda"
                            >
                                <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                            </Button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        {hasActiveFilters && (
                            <Badge
                                variant="secondary"
                                className="flex gap-1.5 px-2.5 py-1 font-medium bg-primary/10 text-primary border-primary/20 animate-in fade-in zoom-in-95 duration-300 h-8"
                            >
                                <Filter className="h-3 w-3" />
                                <span className="hidden sm:inline">
                                    {activeFiltersCount}{" "}
                                    {activeFiltersCount === 1
                                        ? "filtro activo"
                                        : "filtros activos"}
                                </span>
                                <span className="sm:hidden">{activeFiltersCount}</span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={onClearFilters}
                                    className="h-auto px-1 py-0.5 ml-1 hover:bg-primary/20 rounded text-xs"
                                    aria-label="Limpiar filtros"
                                >
                                    <X className="h-3 w-3 mr-1" />
                                    Limpiar
                                </Button>
                            </Badge>
                        )}

                        <div className="flex items-center gap-2 px-1">
                            {hasActiveFilters && !isAnyPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                                        Filtrado
                                    </span>
                                </div>
                            )}
                            {!hasActiveFilters && !isAnyPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                                    <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">
                                        Total
                                    </span>
                                </div>
                            )}
                            {isAnyPending && (
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/5 border border-primary/10 animate-in fade-in duration-300 h-6">
                                    <div className="h-1 w-1 rounded-full bg-primary animate-bounce" />
                                    <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                                        Cargando
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: sort */}
                <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="outline"
                                className="h-9 text-[11px] w-[150px] justify-between"
                            >
                                <span className="truncate">
                                    {currentSortOption?.label ?? "Ordenar por"}
                                </span>
                                <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                            {BRANCH_SORT_OPTIONS.map((option) => (
                                <DropdownMenuItem
                                    key={option.value}
                                    onClick={() => handleSortChange(option.value)}
                                    className={
                                        optimisticSort === option.value
                                            ? "bg-accent text-accent-foreground"
                                            : ""
                                    }
                                >
                                    {option.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </div>
    );
}
