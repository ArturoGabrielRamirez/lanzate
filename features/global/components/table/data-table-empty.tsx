"use client";

// ** import core packages
import { FileX } from "lucide-react";
import { useTranslations } from "next-intl";

// ** import types
import { Text } from "@/features/global/components/typography/text/text";
import type { DataTableEmptyProps } from "@/features/global/types/data-table-empty";
// ** import ui components
import { TableBody, TableRow, TableCell } from "@/features/shadcn/components/ui/table";
// ** import utils
import { cn } from "@/features/shadcn/utils/cn";

export function DataTableEmpty({
  message,
  columns,
  showIcon = true,
  action
}: DataTableEmptyProps) {
  const t = useTranslations('global.table');
  const displayMessage = message ?? t('noResults');
  return (
    <TableBody>
      <TableRow>
        <TableCell
          colSpan={columns}
          className={cn(
            "h-24 text-center",
            "text-muted-foreground"
          )}
        >
          <div className="flex flex-col items-center justify-center gap-3">
            {showIcon && (
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-muted/50">
                <FileX className="h-6 w-6 text-muted-foreground/70" />
              </div>
            )}

            <div className="space-y-1">
              <Text size="xs" tone="inherit" weight="medium">{displayMessage}</Text>
              {action && (
                <div className="mt-2">
                  {action}
                </div>
              )}
            </div>
          </div>
        </TableCell>
      </TableRow>
    </TableBody>
  );
}