"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { WithShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import { PAGE_SIZE_OPTIONS } from "@/features/global/constants";
import type { ListPaginationProps } from "@/features/global/types/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";

export function ListPagination({
  currentPage,
  pageSize,
  totalItems,
  isLoading = false,
  onPageChange = () => { },
  onPageSizeChange = () => { },
  isPending = false,
}: ListPaginationProps) {
  const t = useTranslations("pagination");
  // While loading the count is unknown: one page and dashes, in the same layout as the loaded
  // paginator, so nothing moves when the data arrives
  const totalPages = isLoading ? 1 : Math.ceil(totalItems / pageSize);
  const hasNextPage = currentPage < totalPages;
  const hasPrevPage = currentPage > 1;
  const isDisabled = isLoading || isPending;
  // A size that is not an option (an old ?pageSize=5 link) is still shown, in its place
  const pageSizeOptions = (PAGE_SIZE_OPTIONS as readonly string[]).includes(String(pageSize))
    ? [...PAGE_SIZE_OPTIONS]
    : [...PAGE_SIZE_OPTIONS, String(pageSize)].sort((a, b) => Number(a) - Number(b));
  const dash = <span className="font-medium">—</span>;

  return (
    <div className="flex flex-col-reverse md:flex-col items-center justify-between gap-4 sm:flex-row">
      <div className="hidden md:flex items-center gap-4">
        <div className="text-sm text-muted-foreground whitespace-nowrap">
          {t("showing")}{" "}
          {isLoading ? dash : <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span>}{" "}
          {t("to")}{" "}
          {isLoading ? dash : (
            <span className="font-medium">
              {Math.min(currentPage * pageSize, totalItems)}
            </span>
          )}{" "}
          {t("of")} {isLoading ? dash : <span className="font-medium">{totalItems}</span>} {t("items")}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground whitespace-nowrap hidden md:inline">
            {t("rowsPerPage")}
          </span>
          <Select
            value={pageSize.toString()}
            onValueChange={onPageSizeChange}
            disabled={isDisabled}
          >
            <SelectTrigger className="h-8 w-17.5">
              <SelectValue placeholder={pageSize.toString()} />
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-2 w-full justify-between">
        <WithShortcut letter=",">
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!hasPrevPage || isDisabled}
            className="gap-1"
            aria-label={t("previous")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </WithShortcut>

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
                variant={currentPage === pageNum ? "default" : "outline"}
                size="icon-lg"
                onClick={() => onPageChange(pageNum)}
                disabled={isDisabled}
              >
                {pageNum}
              </Button>
            );
          })}
        </div>

        <WithShortcut letter=".">
          <Button
            variant="outline"
            size="icon-lg"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!hasNextPage || isDisabled}
            className="gap-1"
            aria-label={t("next")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </WithShortcut>
      </div>
    </div>
  );
}

