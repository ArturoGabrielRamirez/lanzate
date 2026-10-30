"use client"

import { BaseCard } from "@/features/global/components/base-card"
import type { IndustrialTableRowProps } from "@/features/global/types/industrial-table.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Flat row for an industrial table: a BaseCard without its own frame, because
 * IndustrialTableShell supplies the outer border and the row list the dividers.
 * Pass the same `gridClassName` as the IndustrialTableHeader.
 */
export function IndustrialTableRow({ gridClassName, className, ...props }: IndustrialTableRowProps) {
  return (
    <BaseCard
      variant="outline"
      rounded="none"
      hover="muted"
      size="sm"
      {...props}
      layout="row"
      divided
      padding="none"
      columnGap="none"
      className={cn(
        "border-0 shadow-none",
        "*:data-[slot=base-card-content]:border-l-0",
        "md:grid! md:items-stretch md:*:data-[slot=base-card-content]:border-l",
        gridClassName,
        className,
      )}
    />
  )
}
