"use client"

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { ChevronLeft, ChevronRight, Trash2, Archive, CheckCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { bulkUpdateProductsAction } from '@/features/products/actions';
import { ProductCardRow } from '@/features/products/components/product-card-row';
import { ProductFilters } from '@/features/products/components/product-filters';
import { PRODUCT_UI_MESSAGES } from '@/features/products/constants';
import type { BulkProductOperation, ProductListContainerProps } from '@/features/products/types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';
import { cn } from '@/features/shadcn/utils/cn';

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
    }
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: {
      duration: 0.2,
      ease: "easeIn",
    }
  }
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
  storeId: _storeId,
  subdomain,
}: ProductListContainerProps) {
  const t = useTranslations();
  // Bulk selection state
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  // nuqs search params state management
  const [searchParams, setSearchParams] = useQueryStates({
    search: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    sort: parseAsString.withDefault('createdAt'),
    page: parseAsInteger.withDefault(1),
    pageSize: parseAsInteger.withDefault(10),
  }, { shallow: false });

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
        search: '',
        status: '',
        sort: 'createdAt',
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
  const handleBulkAction = async (type: 'archive' | 'delete' | 'activate') => {
    if (selectedProducts.size === 0) return;

    startTransition(async () => {
      try {
        const productIds = Array.from(selectedProducts);
        const result = await bulkUpdateProductsAction(
          productIds,
          _storeId,
          { type } as BulkProductOperation
        );

        if (result.hasError) {
          toast.error(result.message || 'Error al procesar la acción en lote');
        } else {
          toast.success(result.message || 'Operación completada con éxito');
          setSelectedProducts(new Set());
        }
      } catch (error) {
        toast.error('Ocurrió un error inesperado');
        console.error(error);
      }
    });
  };

  const totalPages = Math.ceil(_total / searchParams.pageSize);
  const hasNextPage = searchParams.page < totalPages;
  const hasPrevPage = searchParams.page > 1;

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
    <div className="flex w-full flex-col gap-4">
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

      <div className={cn(
        "flex w-full flex-col gap-1.5 transition-opacity duration-200",
        isPending && "opacity-60 pointer-events-none"
      )}>
        {/* Empty state */}
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/10 p-12">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6 text-muted-foreground"
              >
                <path d="M3 3h18v18H3zM21 9H3M21 15H3M12 3v18" />
              </svg>
            </div>
            <h3 className="mb-1 text-lg font-semibold">
              {t(PRODUCT_UI_MESSAGES.NO_PRODUCTS)}
            </h3>
            <p className="text-sm text-muted-foreground">
              {searchParams.search || searchParams.status
                ? "No se encontraron productos con los filtros aplicados"
                : t(PRODUCT_UI_MESSAGES.NO_PRODUCTS_DESCRIPTION)}
            </p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col gap-1.5"
          >
            {/* Header row with column labels */}
            <div className="mb-2 flex items-center rounded-lg border bg-muted/30 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <div className="flex w-10 shrink-0 items-center justify-center -ml-2">
                <input
                  type="checkbox"
                  checked={selectedProducts.size === products.length && products.length > 0}
                  ref={el => {
                    if (el) {
                      el.indeterminate = selectedProducts.size > 0 && selectedProducts.size < products.length;
                    }
                  }}
                  onChange={handleToggleSelectAll}
                  className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-2 focus:ring-primary focus:ring-offset-0"
                />
              </div>
              <div className="flex h-10 items-center pl-10">Producto</div>
              <div className="flex flex-1 items-center justify-center">SKU</div>
              <div className="flex flex-1 items-center justify-center">Estado</div>
              <div className="flex flex-1 items-center justify-center">Precio</div>
              <div className="flex flex-1 items-center justify-center">Stock</div>
              <div className="flex w-[100px] items-center justify-end pr-2">Acciones</div>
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
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Bulk actions toolbar - shown when items are selected */}
      {selectedProducts.size > 0 && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-full border bg-card px-6 py-3 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center gap-2 border-r pr-4">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {selectedProducts.size}
            </div>
            <span className="text-sm font-medium">
              Seleccionados
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleBulkAction('activate')}
              disabled={isPending}
              className="h-9 gap-2 px-3 hover:bg-emerald-500/10 hover:text-emerald-600"
            >
              <CheckCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Activar</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleBulkAction('archive')}
              disabled={isPending}
              className="h-9 gap-2 px-3 hover:bg-amber-500/10 hover:text-amber-600"
            >
              <Archive className="h-4 w-4" />
              <span className="hidden sm:inline">Archivar</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (confirm('¿Estás seguro de que deseas eliminar los productos seleccionados? Esta acción no se puede deshacer.')) {
                  handleBulkAction('delete');
                }
              }}
              disabled={isPending}
              className="h-9 gap-2 px-3 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Eliminar</span>
            </Button>
          </div>

          <div className="border-l pl-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedProducts(new Set())}
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
        <div className="flex items-center gap-4">
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            Mostrando <span className="font-medium">{(searchParams.page - 1) * searchParams.pageSize + 1}</span> a{' '}
            <span className="font-medium">{Math.min(searchParams.page * searchParams.pageSize, _total)}</span> de{' '}
            <span className="font-medium">{_total}</span> productos
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground whitespace-nowrap hidden md:inline">Filas por página:</span>
            <Select
              value={searchParams.pageSize.toString()}
              onValueChange={handlePageSizeChange}
              disabled={isPending}
            >
              <SelectTrigger className="h-8 w-[70px]">
                <SelectValue placeholder={searchParams.pageSize.toString()} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(searchParams.page - 1)}
            disabled={!hasPrevPage || isPending}
            className="gap-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              // Logic to show a window of pages around current page
              let pageNum = searchParams.page;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else {
                if (searchParams.page <= 3) pageNum = i + 1;
                else if (searchParams.page >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = searchParams.page - 2 + i;
              }

              return (
                <Button
                  key={pageNum}
                  variant={searchParams.page === pageNum ? 'default' : 'outline'}
                  size="icon-sm"
                  onClick={() => handlePageChange(pageNum)}
                  disabled={isPending}
                  className="h-8 w-8"
                >
                  {pageNum}
                </Button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(searchParams.page + 1)}
            disabled={!hasNextPage || isPending}
            className="gap-1"
          >
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
