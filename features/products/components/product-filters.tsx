"use client";

import { Search, ChevronDown, X, Filter } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useEffect, useTransition, useOptimistic } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { PRODUCT_STATUS_MESSAGES } from "@/features/products/constants";
import type {
  ProductFiltersProps,
  ProductSortSelectProps,
} from "@/features/products/types/components";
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
  const sortOptions = [
    {
      value: "createdAt-desc",
      label: "Más recientes",
      description: "Productos agregados recientemente primero",
    },
    {
      value: "price-asc",
      label: "Menor precio",
      description: "Productos con el precio más bajo primero",
    },
    {
      value: "price-desc",
      label: "Mayor precio",
      description: "Productos con el precio más alto primero",
    },
    {
      value: "name-asc",
      label: "Nombre A-Z",
      description: "Productos ordenados alfabéticamente",
    },
    {
      value: "name-desc",
      label: "Nombre Z-A",
      description: "Productos ordenados alfabéticamente en reversa",
    },
  ];

  const currentOption = sortOptions.find((option) => option.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn("justify-between w-full md:w-48", className)}
        >
          <span className="truncate">
            {currentOption?.label || "Ordenar por"}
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
    { value: "", label: "Todos los estados" },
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
  onSearchChange,
  onSortChange,
  onStatusChange,
  onClearFilters,
  isPending: parentIsPending,
  className = "",
}: ProductFiltersProps) {
  const [localSearch, setLocalSearch] = useState(search);
  const [isPending, startTransition] = useTransition();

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
    }, 400);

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

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left side: Search, Active Filters, and Results Status */}
        <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center">
          {/* Search Input */}
          <div className="w-full md:max-w-[220px]">
            <InputField
              label="Buscar productos"
              ariaLabel="Buscar productos"
              hideLabel
              placeholder="Buscar..."
              value={localSearch}
              inputMode="search"
              onChange={(e) => setLocalSearch(e.currentTarget.value)}
              className={cn(
                "h-9 transition-all duration-200",
                "has-[[data-slot=input-group-control]:focus-visible]:ring-primary/20",
              )}
              inputClassName="text-xs md:text-xs"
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
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setLocalSearch("")}
                  className="h-8 w-8 p-0 hover:bg-transparent"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </Button>
              ) : undefined}
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Active filters badge with integrated clear button */}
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

            {/* Status Indicator - Show "Filtrado" when filters active, "Total" when no filters, loading indicator when pending */}
            <div className="flex items-center gap-2 px-1">
              {hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-primary/10 border border-primary/20 h-6">
                  <span className="text-[9px] font-bold uppercase text-primary tracking-tighter">
                    Filtrado
                  </span>
                </div>
              )}
              
              {!hasActiveFilters && !(isPending || parentIsPending) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-muted/20 border border-muted/30 h-6">
                  <span className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter">
                    Total
                  </span>
                </div>
              )}
              
              {(isPending || parentIsPending) && (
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

        {/* Right side: Filters and Sorting */}
        <div className="flex flex-wrap items-center gap-2">
          <ProductStatusSelect
            value={optimisticStatus}
            onChange={handleStatusChange}
            className="h-9 text-[11px] w-[140px]"
          />

          <ProductSortSelect
            value={optimisticSort}
            onChange={handleSortChange}
            className="h-9 text-[11px] w-[150px]"
          />
        </div>
      </div>
    </div>
  );
}
