"use client";

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { PRODUCT_PAGE_SIZE_OPTIONS } from '@/features/products/constants';
import type { ProductPaginationProps } from '@/features/products/types/components';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/features/shadcn/components/ui/select';

export function ProductPagination({
    currentPage,
    pageSize,
    totalItems,
    isLoading = false,
    onPageChange,
    onPageSizeChange,
    isPending = false,
}: ProductPaginationProps) {
    const t = useTranslations("products.pagination");
    const totalPages = Math.ceil(totalItems / pageSize);
    const hasNextPage = currentPage < totalPages;
    const hasPrevPage = currentPage > 1;

    if (isLoading) {
        return (
            <div className="mt-4 flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
                <div className="flex items-center gap-4">
                    <div className="text-sm text-muted-foreground whitespace-nowrap">
                        {t("showing")} <span className="font-medium">—</span> {t("to")}{' '}
                        <span className="font-medium">—</span> {t("of")}{' '}
                        <span className="font-medium">—</span> {t("items")}
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground whitespace-nowrap hidden md:inline">{t("rowsPerPage")}</span>
                        <Select value={pageSize.toString()} disabled>
                            <SelectTrigger className="h-8 w-17.5">
                                <SelectValue placeholder={pageSize.toString()} />
                            </SelectTrigger>
                            <SelectContent>
                                {PRODUCT_PAGE_SIZE_OPTIONS.map((size) => (
                                    <SelectItem key={size} value={size.toString()}>{size}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled className="gap-1">
                        <ChevronLeft className="h-4 w-4" />
                        {t("previous")}
                    </Button>
                    <div className="flex items-center gap-1">
                        <Button variant="default" size="icon-sm" disabled className="h-8 w-8">
                            {currentPage}
                        </Button>
                    </div>
                    <Button variant="outline" size="sm" disabled className="gap-1">
                        {t("next")}
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col-reverse md:flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="hidden md:flex items-center gap-4">
                <div className="text-sm text-muted-foreground whitespace-nowrap">
                    {t("showing")} <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> {t("to")}{' '}
                    <span className="font-medium">{Math.min(currentPage * pageSize, totalItems)}</span> {t("of")}{' '}
                    <span className="font-medium">{totalItems}</span> {t("items")}
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground whitespace-nowrap hidden md:inline">{t("rowsPerPage")}</span>
                    <Select
                        value={pageSize.toString()}
                        onValueChange={onPageSizeChange}
                        disabled={isPending}
                    >
                        <SelectTrigger className="h-8 w-17.5">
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

            <div className="flex items-center gap-2 w-full justify-between">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={!hasPrevPage || isPending}
                    className="gap-1"
                >
                    <ChevronLeft className="h-4 w-4" />
                    {t("previous")}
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
                    {t("next")}
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
