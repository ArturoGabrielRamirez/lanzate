"use client";

import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { ProductPaginationProps } from '@/features/products/types/product-listing.types';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/features/shadcn/components/ui/select';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function ProductPagination({
    currentPage,
    pageSize,
    totalItems,
    isLoading = false,
    onPageChange,
    onPageSizeChange,
    isPending = false,
}: ProductPaginationProps) {
    const totalPages = Math.ceil(totalItems / pageSize);
    const hasNextPage = currentPage < totalPages;
    const hasPrevPage = currentPage > 1;

    if (isLoading) {
        return (
            <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
                <div className="flex items-center gap-4">
                    <div className="text-sm text-muted-foreground whitespace-nowrap">
                        Mostrando <Skeleton className="inline-block h-4 w-4" /> a{' '}
                        <Skeleton className="inline-block h-4 w-4" /> de{' '}
                        <Skeleton className="inline-block h-4 w-6" /> productos
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-24 hidden md:inline" />
                        <Skeleton className="h-8 w-[70px]" />
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Skeleton className="h-9 w-24" />
                    <div className="flex items-center gap-1">
                        {Array.from({ length: 3 }).map((_, i) => (
                            <Skeleton key={i} className="h-8 w-8" />
                        ))}
                    </div>
                    <Skeleton className="h-9 w-24" />
                </div>
            </div>
        );
    }

    return (
        <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
            <div className="flex items-center gap-4">
                <div className="text-sm text-muted-foreground whitespace-nowrap">
                    Mostrando <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> a{' '}
                    <span className="font-medium">{Math.min(currentPage * pageSize, totalItems)}</span> de{' '}
                    <span className="font-medium">{totalItems}</span> productos
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground whitespace-nowrap hidden md:inline">Filas por página:</span>
                    <Select
                        value={pageSize.toString()}
                        onValueChange={onPageSizeChange}
                        disabled={isPending}
                    >
                        <SelectTrigger className="h-8 w-[70px]">
                            <SelectValue placeholder={pageSize.toString()} />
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
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={!hasPrevPage || isPending}
                    className="gap-1"
                >
                    <ChevronLeft className="h-4 w-4" />
                    Anterior
                </Button>

                <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                        let pageNum = currentPage;
                        if (totalPages <= 5) {
                            pageNum = i + 1;
                        } else {
                            if (currentPage <= 3) pageNum = i + 1;
                            else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                            else pageNum = currentPage - 2 + i;
                        }

                        return (
                            <Button
                                key={pageNum}
                                variant={currentPage === pageNum ? 'default' : 'outline'}
                                size="icon-sm"
                                onClick={() => onPageChange(pageNum)}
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
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={!hasNextPage || isPending}
                    className="gap-1"
                >
                    Siguiente
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
